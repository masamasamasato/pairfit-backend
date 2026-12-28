// Controller 層の入力・出力。HTTP と OpenAPI の形式に合わせる。
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import type { components } from "../generated/api-types";
import type { GetHomeSummaryOutput, HomeMember } from "../services/home/models";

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

export interface MapHomeSummaryInput {
  summary: GetHomeSummaryOutput;
}
export type MapHomeSummaryOutput = HomeSummaryResponse;

export interface MapHomeMemberInput {
  member: HomeMember;
}
export type MapHomeMemberOutput = HomeMemberResponse;

export interface ToErrorResponseInput {
  error: unknown;
}
export type ToErrorResponseOutput = JsonResponse<components["schemas"]["Error"]>;
