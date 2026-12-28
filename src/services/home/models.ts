// Service 層と Flow 層の入力・出力と、その変換処理。ドメインの値を camelCase で表す。
import type { ColorCode, Gender, UserRecord } from "../../repositories/models";
import type {
  CalculateBodyStageOutput, DateRange, DistanceLeadOutput, DistanceSeriesPoint, HomeTravelChallenge, Period,
  WeightLeadOutput, WeightSeriesPoint, WithoutPrivateBodyData,
} from "./logic/models";

export interface GetHomeSummaryInput {
  /** Controller が取り出したままのユーザー ID。検証は Service 層で行う */
  userId: unknown;
  /** Controller が取り出したままの期間。省略時は week */
  period?: unknown;
}

/** ホームの1人分の比較情報。生体重・BMI は含めない */
export interface HomeMember extends WithoutPrivateBodyData {
  userId: string;
  name?: string;
  gender?: Gender;
  colorCode?: ColorCode;
  bodyStage: number;
  weightChangeKg: number | null;
  distanceKm: number;
}

/** ホーム集計。生体重・BMI は含めない */
export interface GetHomeSummaryOutput extends WithoutPrivateBodyData {
  period: Period;
  periodStartDate: string;
  periodEndDate: string;
  me: HomeMember;
  partner: HomeMember | null;
  lead: {
    weight?: NonNullable<WeightLeadOutput>;
    distance?: NonNullable<DistanceLeadOutput>;
  };
  weightSeries: WeightSeriesPoint[];
  distanceSeries: DistanceSeriesPoint[];
  travelChallenge: HomeTravelChallenge | null;
}

export interface GetHomeSummaryFlowInput extends GetHomeSummaryInput {
  today: string;
}
export type GetHomeSummaryFlowOutput = GetHomeSummaryOutput;

export interface ToHomeMemberInput {
  user: UserRecord;
  bodyStage: number;
  weightChangeKg: number | null;
  distanceKm: number;
}
export type ToHomeMemberOutput = HomeMember;

export interface ToHomeSummaryLeadInput {
  weight: WeightLeadOutput;
  distance: DistanceLeadOutput;
}
export type ToHomeSummaryLeadOutput = GetHomeSummaryOutput["lead"];

/** Logic が求めたリード差を、該当する項目だけ持つ出力にする */
export function toHomeSummaryLead(input: ToHomeSummaryLeadInput): ToHomeSummaryLeadOutput {
  const lead: ToHomeSummaryLeadOutput = {};
  if (input.weight) lead.weight = input.weight;
  if (input.distance) lead.distance = input.distance;
  return lead;
}

/** ホームの1人分の比較情報にする。生体重・BMI は入れない */
export function toHomeMember(input: ToHomeMemberInput): ToHomeMemberOutput {
  const { user, bodyStage, weightChangeKg, distanceKm } = input;
  const member: ToHomeMemberOutput = {
    userId: user.userId,
    bodyStage,
    weightChangeKg,
    distanceKm,
  };
  if (user.name != null) member.name = user.name;
  if (user.gender != null) member.gender = user.gender;
  if (user.colorCode != null) member.colorCode = user.colorCode;
  return member;
}

export interface ToGetHomeSummaryFlowOutputInput
  extends Omit<GetHomeSummaryFlowOutput, "periodStartDate" | "periodEndDate" | "partner"> {
  range: DateRange;
  partner: UserRecord | null;
  partnerStage: CalculateBodyStageOutput | null;
  partnerWeightChange: number | null;
  partnerDistance: number | null;
}

/** Repository と Logic の結果を Flow の出力にする。生体重・BMI は入れない */
export function toGetHomeSummaryFlowOutput(
  input: ToGetHomeSummaryFlowOutputInput,
): GetHomeSummaryFlowOutput {
  const { partner, partnerStage } = input;
  return {
    period: input.period,
    periodStartDate: input.range.startDate,
    periodEndDate: input.range.endDate,
    me: input.me,
    partner:
      partner && partnerStage != null
        ? toHomeMember({
            user: partner,
            bodyStage: partnerStage,
            weightChangeKg: input.partnerWeightChange,
            distanceKm: input.partnerDistance ?? 0,
          })
        : null,
    lead: input.lead,
    weightSeries: input.weightSeries,
    distanceSeries: input.distanceSeries,
    travelChallenge: input.travelChallenge,
  };
}
