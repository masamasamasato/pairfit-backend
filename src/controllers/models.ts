// Controller 層の入力・出力と、その変換処理。HTTP と OpenAPI の形式に合わせる。
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { ERRORS, ServiceError, type ErrorCode } from "../errors/errorDefinitions";
import type { components } from "../generated/api-types";
import type { GetHomeSummaryInput, GetHomeSummaryOutput, HomeMember } from "../services/home/models";

/** body には Body を JSON にした文字列が入る */
export interface JsonResponse<Body> extends APIGatewayProxyStructuredResultV2 {
  statusCode: number;
  headers: { "content-type": "application/json" };
  body: string;
}

/** ホーム・パートナー向けのレスポンスに生体重・BMI を入れないための制約 */
type WithoutPrivateBodyData = {
  weight_kg?: never;
  current_weight_kg?: never;
  target_weight_kg?: never;
  latest_weight_kg?: never;
  weightKg?: never;
  currentWeightKg?: never;
  targetWeightKg?: never;
  latestWeightKg?: never;
  bmi?: never;
  height_cm?: never;
  heightCm?: never;
};

export type HomeMemberResponse = components["schemas"]["HomeMember"] & WithoutPrivateBodyData;
export type HomeSummaryResponse = Omit<components["schemas"]["HomeSummary"], "me" | "partner" | "lead" | "weight_series" | "distance_series" | "travel_challenge"> &
  WithoutPrivateBodyData & {
    me: HomeMemberResponse;
    partner: HomeMemberResponse | null;
    lead: {
      weight?: NonNullable<components["schemas"]["HomeSummary"]["lead"]["weight"]> & WithoutPrivateBodyData;
      distance?: NonNullable<components["schemas"]["HomeSummary"]["lead"]["distance"]> & WithoutPrivateBodyData;
    };
    weight_series: (components["schemas"]["HomeSummary"]["weight_series"][number] & WithoutPrivateBodyData)[];
    distance_series: (components["schemas"]["HomeSummary"]["distance_series"][number] & WithoutPrivateBodyData)[];
    travel_challenge?:
      | (NonNullable<components["schemas"]["HomeSummary"]["travel_challenge"]> & WithoutPrivateBodyData)
      | null;
  };

export type GetHomeSummaryControllerInput = APIGatewayProxyEventV2;
export type GetHomeSummaryControllerOutput = JsonResponse<
  HomeSummaryResponse | components["schemas"]["Error"]
>;

export interface ToErrorResponseInput {
  error: unknown;
}
export type ToErrorResponseOutput = JsonResponse<components["schemas"]["Error"]>;

type AuthorizedEvent = APIGatewayProxyEventV2 & {
  requestContext: APIGatewayProxyEventV2["requestContext"] & {
    authorizer?: { jwt?: { claims?: Record<string, unknown> } };
  };
};

/** HTTP イベントを Service の入力にする。値は検証せずに渡す */
export function toGetHomeSummaryServiceInput(
  event: GetHomeSummaryControllerInput,
): GetHomeSummaryInput {
  const claims = (event as AuthorizedEvent).requestContext?.authorizer?.jwt?.claims;
  return {
    userId: claims?.sub,
    period: event.queryStringParameters?.period,
  };
}

/** Service の出力を成功時の HTTP レスポンスにする */
export function toGetHomeSummaryControllerOutput(
  summary: GetHomeSummaryOutput,
): GetHomeSummaryControllerOutput {
  return {
    statusCode: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(toHomeSummaryResponse(summary)),
  };
}

/** Service の出力を OpenAPI のレスポンス形式に変換する。生体重・BMI は含めない */
export function toHomeSummaryResponse(s: GetHomeSummaryOutput): HomeSummaryResponse {
  const response: HomeSummaryResponse = {
    period: s.period,
    period_start_date: s.periodStartDate,
    period_end_date: s.periodEndDate,
    me: toHomeMemberResponse(s.me),
    partner: s.partner ? toHomeMemberResponse(s.partner) : null,
    lead: {},
    weight_series: s.weightSeries.map((p) => ({
      date: p.date,
      me_change_kg: p.meChangeKg,
      partner_change_kg: p.partnerChangeKg,
    })),
    distance_series: s.distanceSeries.map((p) => ({
      date: p.date,
      me_distance_km: p.meDistanceKm,
      partner_distance_km: p.partnerDistanceKm,
    })),
    travel_challenge: s.travelChallenge
      ? {
          course_id: s.travelChallenge.courseId,
          course_name: s.travelChallenge.courseName,
          displayed: s.travelChallenge.displayed,
          total_distance_km: s.travelChallenge.totalDistanceKm,
          me_total_distance_km: s.travelChallenge.meTotalDistanceKm,
          partner_total_distance_km: s.travelChallenge.partnerTotalDistanceKm,
          distance_diff_km: s.travelChallenge.distanceDiffKm,
          next_checkpoint: s.travelChallenge.nextCheckpoint
            ? {
                name: s.travelChallenge.nextCheckpoint.name,
                remaining_km: s.travelChallenge.nextCheckpoint.remainingKm,
              }
            : null,
        }
      : null,
  };
  if (s.lead.weight) {
    response.lead.weight = { leader: s.lead.weight.leader, diff_kg: s.lead.weight.diffKg };
  }
  if (s.lead.distance) {
    response.lead.distance = { leader: s.lead.distance.leader, diff_km: s.lead.distance.diffKm };
  }
  return response;
}

export function toHomeMemberResponse(m: HomeMember): HomeMemberResponse {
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

// Service 層のエラーを HTTP ステータスと OpenAPI のエラーレスポンスに変換する。
export function toErrorResponse(input: ToErrorResponseInput): ToErrorResponseOutput {
  const { error } = input;
  let code: ErrorCode;
  if (error instanceof ServiceError) {
    code = error.code;
  } else {
    console.error("想定外のエラーが発生しました。", error);
    code = "INTERNAL_SERVER_ERROR";
  }
  const definition = ERRORS[code];
  const body: components["schemas"]["Error"] = {
    code,
    message: definition.message,
  };

  return {
    statusCode: definition.status,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}
