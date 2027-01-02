import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { MAP_ERROR_BY_CODE, ServiceError, type ErrorCode } from "../errors/errorDefinitions";
import type { components } from "../generated/api-types";
import type { GetHomeSummaryInput, GetHomeSummaryOutput, HomeMember, WithoutPrivateBodyData } from "../services/home/models";
import type { GetMeInput, GetMeOutput, ResetMyDataInput, ResetMyDataOutput, UpdateMeInput, UpdateMeOutput } from "../services/me/models";
import type { CreatePairInviteInput, CreatePairInviteOutput, DeletePairInput, DeletePairOutput, GetPairInput, GetPairOutput, JoinPairInput, JoinPairOutput, PartnerProfileOutput } from "../services/pair/models";
import type { DeleteWeightInput, ListWeightsInput, ListWeightsOutput, SaveWeightInput, SaveWeightOutput } from "../services/weight/models";
import type { CreateWalkInput, CreateWalkOutput, DeleteWalkInput, GetWalkInput, GetWalkOutput, ListWalksInput, ListWalksOutput, WalkDetailOutput } from "../services/walk/models";
import type { CreateSpotInput, CreateSpotOutput, DeleteSpotInput, ListSpotsInput, ListSpotsOutput, SpotOutput, UpdateSpotInput, UpdateSpotOutput } from "../services/spot/models";
import type { CreatePresignedUploadInput, CreatePresignedUploadOutput } from "../services/media/models";
import type { ListTravelChallengesInput, ListTravelChallengesOutput, SelectTravelChallengeInput, SelectTravelChallengeOutput, TravelChallengeOutput } from "../services/travelChallenge/models";
import type { DeleteAccountInput, DeleteAccountOutput, GetAccountDeletionInput, GetAccountDeletionOutput } from "../services/account/models";
import type { SaveWalkingDistanceInput, SaveWalkingDistanceOutput } from "../services/walkingDistance/models";
import {
  CONTENT_TYPE_HEADER,
  CACHE_CONTROL_HEADER,
  CACHE_CONTROL_NO_STORE,
  HTTP_STATUS_ACCEPTED,
  HTTP_STATUS_CREATED,
  HTTP_STATUS_NO_CONTENT,
  HTTP_STATUS_OK,
  JSON_CONTENT_TYPE,
  UNEXPECTED_ERROR_LOG,
} from "../constants";

interface JsonResponse extends APIGatewayProxyStructuredResultV2 {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

/** 入れ子の項目を含め、レスポンスに生体重・BMI を入れられないようにする */
type PublicResponse<T> = T extends object
  ? T extends readonly (infer U)[]
    ? PublicResponse<U>[]
    : { [K in keyof T]: PublicResponse<T[K]> } & WithoutPrivateBodyData
  : T;

type HomeMemberResponse = PublicResponse<components["schemas"]["HomeMember"]>;
export type HomeSummaryResponse = PublicResponse<components["schemas"]["HomeSummary"]>;

export interface GetHomeSummaryControllerInput extends Omit<APIGatewayProxyEventV2, "requestContext"> {
  requestContext: {
    authorizer?: { jwt?: { claims?: Record<string, unknown> } };
  };
}
export type GetHomeSummaryControllerOutput = JsonResponse;

/** HTTP イベントを Service の入力にする。値は検証せずに渡す */
export function toGetHomeSummaryServiceInput(event: GetHomeSummaryControllerInput): GetHomeSummaryInput {
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    period: event.queryStringParameters?.period,
  };
}

export function toGetHomeSummaryControllerOutput(summary: GetHomeSummaryOutput): GetHomeSummaryControllerOutput {
  const response: HomeSummaryResponse = {
    period: summary.period,
    period_start_date: summary.periodStartDate,
    period_end_date: summary.periodEndDate,
    me: toHomeMemberResponse(summary.me),
    partner: summary.partner ? toHomeMemberResponse(summary.partner) : null,
    lead: {},
    weight_series: summary.listWeightSeries.map((point) => ({
      date: point.date,
      me_change_kg: point.meChangeKg,
      partner_change_kg: point.partnerChangeKg,
    })),
    distance_series: summary.listDistanceSeries.map((point) => ({
      date: point.date,
      me_distance_km: point.meDistanceKm,
      partner_distance_km: point.partnerDistanceKm,
    })),
    travel_challenge: toTravelChallengeResponse(summary.travelChallenge),
    weekly_result: summary.weeklyResult,
  };
  if (summary.lead.weight) {
    response.lead.weight = { leader: summary.lead.weight.leader, diff_kg: summary.lead.weight.diffKg };
  }
  if (summary.lead.distance) {
    response.lead.distance = { leader: summary.lead.distance.leader, diff_km: summary.lead.distance.diffKm };
  }
  return {
    statusCode: HTTP_STATUS_OK,
    headers: { [CONTENT_TYPE_HEADER]: JSON_CONTENT_TYPE },
    body: JSON.stringify(response),
  };
}

function toTravelChallengeResponse(challenge: GetHomeSummaryOutput["travelChallenge"]): HomeSummaryResponse["travel_challenge"] {
  if (!challenge) return null;
  const travelChallenge: NonNullable<HomeSummaryResponse["travel_challenge"]> = {
    course_id: challenge.courseId,
    course_name: challenge.courseName,
    displayed: challenge.displayed,
    total_distance_km: challenge.totalDistanceKm,
    me_total_distance_km: challenge.meTotalDistanceKm,
    partner_total_distance_km: challenge.partnerTotalDistanceKm,
    distance_diff_km: challenge.distanceDiffKm,
    next_checkpoint: null,
  };
  if (challenge.nextCheckpoint) {
    travelChallenge.next_checkpoint = {
      name: challenge.nextCheckpoint.name,
      remaining_km: challenge.nextCheckpoint.remainingKm,
    };
  }
  return travelChallenge;
}

function toHomeMemberResponse(homeMember: HomeMember): HomeMemberResponse {
  const member: HomeMemberResponse = {
    user_id: homeMember.userId,
    body_stage: homeMember.bodyStage,
    weight_change_kg: homeMember.weightChangeKg,
    distance_km: homeMember.distanceKm,
  };
  if (homeMember.name !== undefined) member.name = homeMember.name;
  if (homeMember.gender !== undefined) member.gender = homeMember.gender;
  if (homeMember.colorCode !== undefined) member.color_code = homeMember.colorCode;
  return member;
}

export interface ToErrorResponseInput {
  error: unknown;
}
export type ToErrorResponseOutput = JsonResponse;

export function toErrorResponse({ error }: ToErrorResponseInput): ToErrorResponseOutput {
  let code: ErrorCode = "INTERNAL_SERVER_ERROR";
  if (error instanceof ServiceError) {
    code = error.code;
  } else {
    console.error(UNEXPECTED_ERROR_LOG, error);
  }
  const { status, message } = MAP_ERROR_BY_CODE[code];
  return {
    statusCode: status,
    headers: { [CONTENT_TYPE_HEADER]: JSON_CONTENT_TYPE },
    body: JSON.stringify({ code, message }),
  };
}

export type ApiControllerInput = GetHomeSummaryControllerInput;

export function parseJsonBody(rawBody: string | undefined): Record<string, unknown> | null {
  if (!rawBody) return null;
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function toJsonResponse(statusCode: number, payload: unknown): JsonResponse {
  return {
    statusCode,
    headers: { [CONTENT_TYPE_HEADER]: JSON_CONTENT_TYPE },
    body: JSON.stringify(payload),
  };
}

export function toNoContentResponse(): APIGatewayProxyStructuredResultV2 {
  return { statusCode: HTTP_STATUS_NO_CONTENT };
}

export function toCreatedJsonResponse(payload: unknown): JsonResponse {
  return toJsonResponse(HTTP_STATUS_CREATED, payload);
}

// プロフィール取得・更新・記録リセット
export type GetMeControllerInput = ApiControllerInput;
export type GetMeControllerOutput = JsonResponse;
export type UpdateMeControllerInput = ApiControllerInput;
export type UpdateMeControllerOutput = JsonResponse;
export type ResetMyDataControllerInput = ApiControllerInput;
export type ResetMyDataControllerOutput = JsonResponse;

export function toGetMeServiceInput(event: GetMeControllerInput): GetMeInput {
  return { userId: event.requestContext?.authorizer?.jwt?.claims?.sub };
}

export function toGetMeControllerOutput(me: GetMeOutput): GetMeControllerOutput {
  const response: components["schemas"]["Me"] = {
    user_id: me.userId,
    profile_registered: me.profileRegistered,
    target_weight_kg: me.targetWeightKg,
    current_weight_kg: me.currentWeightKg,
    bmi: me.bmi,
    body_stage: me.bodyStage,
    pair_status: me.pairStatus,
    pair_id: me.pairId,
  };
  if (me.name !== undefined) response.name = me.name;
  if (me.gender !== undefined) response.gender = me.gender;
  if (me.heightCm !== undefined) response.height_cm = me.heightCm;
  if (me.colorCode !== undefined) response.color_code = me.colorCode;
  if (me.area !== undefined) response.area = me.area;
  return toJsonResponse(HTTP_STATUS_OK, response);
}

export function toUpdateMeServiceInput(event: UpdateMeControllerInput): UpdateMeInput {
  const parsedBody = parseJsonBody(event.body);
  if (!parsedBody) {
    return {
      userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
      isValidBody: false,
    };
  }
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    isValidBody: true,
    hasName: "name" in parsedBody,
    name: parsedBody.name,
    hasGender: "gender" in parsedBody,
    gender: parsedBody.gender,
    hasHeightCm: "height_cm" in parsedBody,
    heightCm: parsedBody.height_cm,
    hasColorCode: "color_code" in parsedBody,
    colorCode: parsedBody.color_code,
    hasArea: "area" in parsedBody,
    area: parsedBody.area,
    hasCurrentWeightKg: "current_weight_kg" in parsedBody,
    currentWeightKg: parsedBody.current_weight_kg,
    hasTargetWeightKg: "target_weight_kg" in parsedBody,
    targetWeightKg: parsedBody.target_weight_kg,
  };
}

export function toUpdateMeControllerOutput(me: UpdateMeOutput): UpdateMeControllerOutput {
  return toGetMeControllerOutput(me);
}

export function toResetMyDataServiceInput(event: ResetMyDataControllerInput): ResetMyDataInput {
  return { userId: event.requestContext?.authorizer?.jwt?.claims?.sub };
}

export function toResetMyDataControllerOutput(result: ResetMyDataOutput): ResetMyDataControllerOutput {
  const response: components["schemas"]["ResetResult"] = {
    reset: result.reset,
    deleted_weight_logs: result.deletedWeightLogs,
    deleted_walk_sessions: result.deletedWalkSessions,
    travel_challenges_reset: result.travelChallengesReset,
    reset_at: result.resetAt,
  };
  return toJsonResponse(HTTP_STATUS_OK, response);
}

// ペア取得・解除・招待・参加
type PartnerProfileResponse = PublicResponse<components["schemas"]["PartnerProfile"]>;
export type GetPairControllerInput = ApiControllerInput;
export type GetPairControllerOutput = JsonResponse;
export type DeletePairControllerInput = ApiControllerInput;
export type DeletePairControllerOutput = JsonResponse;
export type CreatePairInviteControllerInput = ApiControllerInput;
export type CreatePairInviteControllerOutput = JsonResponse;
export type JoinPairControllerInput = ApiControllerInput;
export type JoinPairControllerOutput = JsonResponse;

function toPartnerProfileResponse(partner: PartnerProfileOutput): PartnerProfileResponse {
  const response: PartnerProfileResponse = {
    user_id: partner.userId,
    name: partner.name,
    body_stage: partner.bodyStage,
  };
  if (partner.gender !== undefined) response.gender = partner.gender;
  if (partner.colorCode !== undefined) response.color_code = partner.colorCode;
  if (partner.area !== undefined) response.area = partner.area;
  return response;
}

export function toGetPairServiceInput(event: GetPairControllerInput): GetPairInput {
  return { userId: event.requestContext?.authorizer?.jwt?.claims?.sub };
}

export function toGetPairControllerOutput(pair: GetPairOutput): GetPairControllerOutput {
  const response: components["schemas"]["Pair"] = {
    pair_status: pair.pairStatus,
    pair_id: pair.pairId,
    created_at: pair.createdAt,
    partner: pair.partner ? toPartnerProfileResponse(pair.partner) : null,
  };
  return toJsonResponse(HTTP_STATUS_OK, response);
}

export function toDeletePairServiceInput(event: DeletePairControllerInput): DeletePairInput {
  return { userId: event.requestContext?.authorizer?.jwt?.claims?.sub };
}

export function toDeletePairControllerOutput(result: DeletePairOutput): DeletePairControllerOutput {
  return toJsonResponse(HTTP_STATUS_OK, { pair_status: result.pairStatus });
}

export function toCreatePairInviteServiceInput(event: CreatePairInviteControllerInput): CreatePairInviteInput {
  return { userId: event.requestContext?.authorizer?.jwt?.claims?.sub };
}

export function toCreatePairInviteControllerOutput(invite: CreatePairInviteOutput): CreatePairInviteControllerOutput {
  const response: components["schemas"]["PairInvite"] = {
    invite_code: invite.inviteCode,
    pair_id: invite.pairId,
    expires_at: invite.expiresAt,
  };
  return toCreatedJsonResponse(response);
}

export function toJoinPairServiceInput(event: JoinPairControllerInput): JoinPairInput {
  const parsedBody = parseJsonBody(event.body);
  if (!parsedBody) {
    return {
      userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
      isValidBody: false,
    };
  }
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    isValidBody: true,
    inviteCode: parsedBody.invite_code,
  };
}

export function toJoinPairControllerOutput(pair: JoinPairOutput): JoinPairControllerOutput {
  return toGetPairControllerOutput(pair);
}

// 体重記録一覧取得
export type ListWeightsControllerInput = ApiControllerInput;
export type ListWeightsControllerOutput = JsonResponse;

export function toListWeightsServiceInput(event: ListWeightsControllerInput): ListWeightsInput {
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    period: event.queryStringParameters?.period,
  };
}

export function toListWeightsControllerOutput(history: ListWeightsOutput): ListWeightsControllerOutput {
  const response: components["schemas"]["WeightHistory"] = {
    period: history.period,
    latest_weight_kg: history.latestWeightKg,
    change_kg: history.changeKg,
    target_weight_kg: history.targetWeightKg,
    records: history.listRecords.map((record) => {
      const item: components["schemas"]["WeightLog"] = {
        recorded_date: record.recordedDate,
        weight_kg: record.weightKg,
      };
      if (record.updatedAt !== undefined) item.updated_at = record.updatedAt;
      return item;
    }),
  };
  return toJsonResponse(HTTP_STATUS_OK, response);
}

// 体重記録保存
export type SaveWeightControllerInput = ApiControllerInput;
export type SaveWeightControllerOutput = JsonResponse;

export function toSaveWeightServiceInput(event: SaveWeightControllerInput): SaveWeightInput {
  const parsedBody = parseJsonBody(event.body);
  if (!parsedBody) {
    return {
      userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
      isValidBody: false,
    };
  }
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    isValidBody: true,
    recordedDate: parsedBody.recorded_date,
    weightKg: parsedBody.weight_kg,
  };
}

export function toSaveWeightControllerOutput(record: SaveWeightOutput): SaveWeightControllerOutput {
  const response: components["schemas"]["WeightLog"] = {
    recorded_date: record.recordedDate,
    weight_kg: record.weightKg,
    updated_at: record.updatedAt,
  };
  return toCreatedJsonResponse(response);
}

// 体重記録削除
export type DeleteWeightControllerInput = ApiControllerInput;
export type DeleteWeightControllerOutput = APIGatewayProxyStructuredResultV2;

export function toDeleteWeightServiceInput(event: DeleteWeightControllerInput): DeleteWeightInput {
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    recordedDate: event.pathParameters?.recorded_date,
  };
}

export function toDeleteWeightControllerOutput(): DeleteWeightControllerOutput {
  return toNoContentResponse();
}

// 散歩記録一覧取得
export type ListWalksControllerInput = ApiControllerInput;
export type ListWalksControllerOutput = JsonResponse;

export function toListWalksServiceInput(event: ListWalksControllerInput): ListWalksInput {
  return { userId: event.requestContext?.authorizer?.jwt?.claims?.sub };
}

export function toListWalksControllerOutput(result: ListWalksOutput): ListWalksControllerOutput {
  const listWalks: components["schemas"]["WalkSummary"][] = result.listWalks.map((walk) => {
    const item: components["schemas"]["WalkSummary"] = {
      walk_id: walk.walkId,
      title: walk.title,
      started_at: walk.startedAt,
      distance_m: walk.distanceM,
      duration_sec: walk.durationSec,
      spot_count: walk.spotCount,
      thumbnail_url: walk.thumbnailUrl,
    };
    if (walk.endedAt !== undefined) item.ended_at = walk.endedAt;
    return item;
  });
  return toJsonResponse(HTTP_STATUS_OK, { walks: listWalks });
}

// 散歩記録登録
export type CreateWalkControllerInput = ApiControllerInput;
export type CreateWalkControllerOutput = JsonResponse;

export function toWalkDetailResponse(detail: WalkDetailOutput): components["schemas"]["WalkDetail"] {
  const response: components["schemas"]["WalkDetail"] = {
    walk_id: detail.walkId,
    title: detail.title,
    started_at: detail.startedAt,
    distance_m: detail.distanceM,
    duration_sec: detail.durationSec,
    average_pace_sec_per_km: detail.averagePaceSecPerKm,
    spot_count: detail.spotCount,
    route_geojson: detail.routeGeojson,
    spots: detail.listSpots.map(toSpotResponse),
  };
  if (detail.endedAt !== undefined) response.ended_at = detail.endedAt;
  return response;
}

export function toCreateWalkServiceInput(event: CreateWalkControllerInput): CreateWalkInput {
  const parsedBody = parseJsonBody(event.body);
  if (!parsedBody) {
    return {
      userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
      isValidBody: false,
    };
  }
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    isValidBody: true,
    title: parsedBody.title,
    startedAt: parsedBody.started_at,
    endedAt: parsedBody.ended_at,
    distanceM: parsedBody.distance_m,
    durationSec: parsedBody.duration_sec,
    routeGeojson: parsedBody.route_geojson,
    listSpotIds: parsedBody.spot_ids,
  };
}

export function toCreateWalkControllerOutput(detail: CreateWalkOutput): CreateWalkControllerOutput {
  return toCreatedJsonResponse(toWalkDetailResponse(detail));
}

// 散歩詳細取得
export type GetWalkControllerInput = ApiControllerInput;
export type GetWalkControllerOutput = JsonResponse;

export function toGetWalkServiceInput(event: GetWalkControllerInput): GetWalkInput {
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    walkId: event.pathParameters?.walk_id,
  };
}

export function toGetWalkControllerOutput(detail: GetWalkOutput): GetWalkControllerOutput {
  return toJsonResponse(HTTP_STATUS_OK, toWalkDetailResponse(detail));
}

// 散歩記録削除
export type DeleteWalkControllerInput = ApiControllerInput;
export type DeleteWalkControllerOutput = APIGatewayProxyStructuredResultV2;

export function toDeleteWalkServiceInput(event: DeleteWalkControllerInput): DeleteWalkInput {
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    walkId: event.pathParameters?.walk_id,
  };
}

export function toDeleteWalkControllerOutput(): DeleteWalkControllerOutput {
  return toNoContentResponse();
}

// スポット一覧取得
export type ListSpotsControllerInput = ApiControllerInput;
export type ListSpotsControllerOutput = JsonResponse;

export function toSpotResponse(spot: SpotOutput): components["schemas"]["Spot"] {
  return {
    spot_id: spot.spotId,
    name: spot.name,
    lat: spot.lat,
    lng: spot.lng,
    memo: spot.memo,
    created_by_user_id: spot.createdByUserId,
    walk_id: spot.walkId,
    created_at: spot.createdAt,
    media: spot.listMedia.map((media) => ({
      s3_key: media.s3Key,
      media_type: media.mediaType,
      url: media.url,
    })),
  };
}

export function toListSpotsServiceInput(event: ListSpotsControllerInput): ListSpotsInput {
  return { userId: event.requestContext?.authorizer?.jwt?.claims?.sub };
}

export function toListSpotsControllerOutput(result: ListSpotsOutput): ListSpotsControllerOutput {
  return toJsonResponse(HTTP_STATUS_OK, { spots: result.listSpots.map(toSpotResponse) });
}

// スポット登録
export type CreateSpotControllerInput = ApiControllerInput;
export type CreateSpotControllerOutput = JsonResponse;

export function toCreateSpotServiceInput(event: CreateSpotControllerInput): CreateSpotInput {
  const parsedBody = parseJsonBody(event.body);
  if (!parsedBody) {
    return {
      userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
      isValidBody: false,
    };
  }
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    isValidBody: true,
    name: parsedBody.name,
    lat: parsedBody.lat,
    lng: parsedBody.lng,
    memo: parsedBody.memo,
    walkId: parsedBody.walk_id,
    listPhotoS3Keys: parsedBody.photo_s3_keys,
  };
}

export function toCreateSpotControllerOutput(spot: CreateSpotOutput): CreateSpotControllerOutput {
  return toCreatedJsonResponse(toSpotResponse(spot));
}

// スポット更新
export type UpdateSpotControllerInput = ApiControllerInput;
export type UpdateSpotControllerOutput = JsonResponse;

export function toUpdateSpotServiceInput(event: UpdateSpotControllerInput): UpdateSpotInput {
  const parsedBody = parseJsonBody(event.body);
  if (!parsedBody) {
    return {
      userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
      spotId: event.pathParameters?.spot_id,
      isValidBody: false,
    };
  }
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    spotId: event.pathParameters?.spot_id,
    isValidBody: true,
    hasName: "name" in parsedBody,
    name: parsedBody.name,
    hasMemo: "memo" in parsedBody,
    memo: parsedBody.memo,
    hasPhotoS3Keys: "photo_s3_keys" in parsedBody,
    listPhotoS3Keys: parsedBody.photo_s3_keys,
  };
}

export function toUpdateSpotControllerOutput(spot: UpdateSpotOutput): UpdateSpotControllerOutput {
  return toJsonResponse(HTTP_STATUS_OK, toSpotResponse(spot));
}

// スポット削除
export type DeleteSpotControllerInput = ApiControllerInput;
export type DeleteSpotControllerOutput = APIGatewayProxyStructuredResultV2;

export function toDeleteSpotServiceInput(event: DeleteSpotControllerInput): DeleteSpotInput {
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    spotId: event.pathParameters?.spot_id,
  };
}

export function toDeleteSpotControllerOutput(): DeleteSpotControllerOutput {
  return toNoContentResponse();
}

// メディアアップロード用URL発行
export type CreatePresignedUploadControllerInput = ApiControllerInput;
export type CreatePresignedUploadControllerOutput = JsonResponse;

export function toCreatePresignedUploadServiceInput(
  event: CreatePresignedUploadControllerInput,
): CreatePresignedUploadInput {
  const parsedBody = parseJsonBody(event.body);
  if (!parsedBody) {
    return {
      userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
      isValidBody: false,
    };
  }
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    isValidBody: true,
    mediaType: parsedBody.media_type,
    contentType: parsedBody.content_type,
    spotId: parsedBody.spot_id,
  };
}

export function toCreatePresignedUploadControllerOutput(
  upload: CreatePresignedUploadOutput,
): CreatePresignedUploadControllerOutput {
  const response: components["schemas"]["PresignedUpload"] = {
    upload_url: upload.uploadUrl,
    method: upload.method,
    headers: upload.headers,
    s3_key: upload.s3Key,
    expires_in_sec: 900,
  };
  return toCreatedJsonResponse(response);
}

// 旅チャレンジ一覧取得
export type ListTravelChallengesControllerInput = ApiControllerInput;
export type ListTravelChallengesControllerOutput = JsonResponse;

export function toTravelChallengeItemResponse(
  course: TravelChallengeOutput,
): components["schemas"]["TravelChallenge"] {
  const me: components["schemas"]["TravelProgress"] = {
    user_id: course.me.userId,
    total_distance_km: course.me.totalDistanceKm,
    progress_rate: course.me.progressRate,
    current_position: course.me.currentPosition,
  };
  if (course.me.colorCode !== undefined) me.color_code = course.me.colorCode;

  let partner: components["schemas"]["TravelProgress"] | null = null;
  if (course.partner) {
    partner = {
      user_id: course.partner.userId,
      total_distance_km: course.partner.totalDistanceKm,
      progress_rate: course.partner.progressRate,
      current_position: course.partner.currentPosition,
    };
    if (course.partner.colorCode !== undefined) partner.color_code = course.partner.colorCode;
  }

  return {
    course_id: course.courseId,
    course_name: course.courseName,
    status: course.status,
    displayed: course.displayed,
    started_at: course.startedAt,
    total_distance_km: course.totalDistanceKm,
    me,
    partner,
    distance_diff_km: course.distanceDiffKm,
    next_checkpoint: course.nextCheckpoint
      ? { name: course.nextCheckpoint.name, remaining_km: course.nextCheckpoint.remainingKm }
      : null,
    checkpoints: course.listCheckpoints.map((checkpoint) => ({
      name: checkpoint.name,
      distance_km: checkpoint.distanceKm,
      passed_by_me: checkpoint.passedByMe,
      passed_by_partner: checkpoint.passedByPartner,
    })),
  };
}

export function toListTravelChallengesServiceInput(
  event: ListTravelChallengesControllerInput,
): ListTravelChallengesInput {
  return { userId: event.requestContext?.authorizer?.jwt?.claims?.sub };
}

export function toListTravelChallengesControllerOutput(
  result: ListTravelChallengesOutput,
): ListTravelChallengesControllerOutput {
  return toJsonResponse(HTTP_STATUS_OK, {
    courses: result.listCourses.map(toTravelChallengeItemResponse),
  });
}

// 旅チャレンジ選択
export type SelectTravelChallengeControllerInput = ApiControllerInput;
export type SelectTravelChallengeControllerOutput = JsonResponse;

export function toSelectTravelChallengeServiceInput(
  event: SelectTravelChallengeControllerInput,
): SelectTravelChallengeInput {
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    courseId: event.pathParameters?.course_id,
  };
}

export function toSelectTravelChallengeControllerOutput(
  course: SelectTravelChallengeOutput,
): SelectTravelChallengeControllerOutput {
  return toJsonResponse(HTTP_STATUS_OK, toTravelChallengeItemResponse(course));
}

// アカウント削除
export type DeleteAccountControllerInput = ApiControllerInput;
export type DeleteAccountControllerOutput = JsonResponse;
export type GetAccountDeletionControllerInput = ApiControllerInput;
export type GetAccountDeletionControllerOutput = JsonResponse;

function readHeader(event: ApiControllerInput, name: string): unknown {
  const headers = event.headers ?? {};
  return headers[name] ?? headers[name.toLowerCase()];
}

export function toDeleteAccountServiceInput(event: DeleteAccountControllerInput): DeleteAccountInput {
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    authorization: readHeader(event, "authorization"),
    requestKey: readHeader(event, "Deletion-Request-Key"),
    appleAuthorizationCode: readHeader(event, "Apple-Authorization-Code"),
  };
}

export function toDeleteAccountControllerOutput(job: DeleteAccountOutput): DeleteAccountControllerOutput {
  return toJsonResponse(HTTP_STATUS_ACCEPTED, {
    deletion_id: job.deletionId,
    deletion_receipt: job.deletionReceipt,
    status: job.status,
    deletion_started: job.deletionStarted,
  });
}

export function toGetAccountDeletionServiceInput(event: GetAccountDeletionControllerInput): GetAccountDeletionInput {
  const deletionReceipt = readHeader(event, "Deletion-Receipt");
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    authorization: readHeader(event, "authorization"),
    deletionReceipt,
    hasDeletionReceipt: deletionReceipt !== undefined,
  };
}

export function toGetAccountDeletionControllerOutput(
  job: GetAccountDeletionOutput,
): GetAccountDeletionControllerOutput {
  return {
    statusCode: HTTP_STATUS_OK,
    headers: {
      [CONTENT_TYPE_HEADER]: JSON_CONTENT_TYPE,
      [CACHE_CONTROL_HEADER]: CACHE_CONTROL_NO_STORE,
    },
    body: JSON.stringify({
      deletion_id: job.deletionId,
      status: job.status,
      deletion_started: job.deletionStarted,
    }),
  };
}

// 歩行距離保存
export type SaveWalkingDistanceControllerInput = ApiControllerInput;
export type SaveWalkingDistanceControllerOutput = JsonResponse;

export function toSaveWalkingDistanceServiceInput(
  event: SaveWalkingDistanceControllerInput,
): SaveWalkingDistanceInput {
  const parsedBody = parseJsonBody(event.body);
  if (!parsedBody) {
    return {
      userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
      recordedDate: event.pathParameters?.recorded_date,
      isValidBody: false,
    };
  }
  return {
    userId: event.requestContext?.authorizer?.jwt?.claims?.sub,
    recordedDate: event.pathParameters?.recorded_date,
    isValidBody: true,
    distanceKm: parsedBody.distance_km,
    source: parsedBody.source,
  };
}

export function toSaveWalkingDistanceControllerOutput(
  record: SaveWalkingDistanceOutput,
): SaveWalkingDistanceControllerOutput {
  const response: components["schemas"]["WalkingDistance"] = {
    recorded_date: record.recordedDate,
    distance_km: record.distanceKm,
    source: record.source,
    updated_at: record.updatedAt,
  };
  return toJsonResponse(HTTP_STATUS_OK, response);
}
