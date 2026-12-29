import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { MAP_ERROR_BY_CODE, ServiceError, type ErrorCode } from "../errors/errorDefinitions";
import type { components } from "../generated/api-types";
import type { GetHomeSummaryInput, GetHomeSummaryOutput, HomeMember, WithoutPrivateBodyData } from "../services/home/models";

interface JsonResponse extends APIGatewayProxyStructuredResultV2 {
  statusCode: number;
  headers: { "content-type": "application/json" };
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
    weight_series: summary.listWeightSeries.map((p) => ({
      date: p.date,
      me_change_kg: p.meChangeKg,
      partner_change_kg: p.partnerChangeKg,
    })),
    distance_series: summary.listDistanceSeries.map((p) => ({
      date: p.date,
      me_distance_km: p.meDistanceKm,
      partner_distance_km: p.partnerDistanceKm,
    })),
    travel_challenge: toTravelChallengeResponse(summary.travelChallenge),
  };
  if (summary.lead.weight) {
    response.lead.weight = { leader: summary.lead.weight.leader, diff_kg: summary.lead.weight.diffKg };
  }
  if (summary.lead.distance) {
    response.lead.distance = { leader: summary.lead.distance.leader, diff_km: summary.lead.distance.diffKm };
  }
  return {
    statusCode: 200,
    headers: { "content-type": "application/json" },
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

function toHomeMemberResponse(m: HomeMember): HomeMemberResponse {
  const member: HomeMemberResponse = {
    user_id: m.userId,
    body_stage: m.bodyStage,
    weight_change_kg: m.weightChangeKg,
    distance_km: m.distanceKm,
  };
  if (m.name !== undefined) member.name = m.name;
  if (m.gender !== undefined) member.gender = m.gender;
  if (m.colorCode !== undefined) member.color_code = m.colorCode;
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
    console.error("想定外のエラーが発生しました。", error);
  }
  const { status, message } = MAP_ERROR_BY_CODE[code];
  return {
    statusCode: status,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code, message }),
  };
}
