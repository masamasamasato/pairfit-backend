import type { ColorCode, Gender, UserRecord } from "../../repositories/models";
import type {
  DateRange, DistanceLeadOutput, DistanceSeriesPoint, HomeTravelChallenge, Period,
  WeightLeadOutput, WeightSeriesPoint, WithoutPrivateBodyData,
} from "./logic/models";

export type { WithoutPrivateBodyData };

export interface GetHomeSummaryInput {
  /** Controller が取り出したままの値。検証は Service 層で行う */
  userId: unknown;
  period?: unknown; // 省略時は week
}

/** ホーム・パートナー向けに公開する1人分の情報 */
export interface HomeMember extends WithoutPrivateBodyData {
  userId: string;
  name?: string;
  gender?: Gender;
  colorCode?: ColorCode;
  bodyStage: number;
  weightChangeKg: number | null;
  distanceKm: number;
}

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
  listWeightSeries: WeightSeriesPoint[];
  listDistanceSeries: DistanceSeriesPoint[];
  travelChallenge: HomeTravelChallenge | null;
  weeklyResult: "me" | "partner" | "tie" | "none" | null;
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

export function toHomeMember({ user, bodyStage, weightChangeKg, distanceKm }: ToHomeMemberInput): ToHomeMemberOutput {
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
  extends Omit<GetHomeSummaryFlowOutput, "periodStartDate" | "periodEndDate" | "lead" | "weeklyResult"> {
  range: DateRange;
  weightRank: WeightLeadOutput;
  distanceRank: DistanceLeadOutput;
  weeklyResult: GetHomeSummaryOutput["weeklyResult"];
}
export function toGetHomeSummaryFlowOutput({ range, weightRank, distanceRank, weeklyResult, ...homeFields }: ToGetHomeSummaryFlowOutputInput): GetHomeSummaryFlowOutput {
  const lead: GetHomeSummaryOutput["lead"] = {};
  if (weightRank) lead.weight = weightRank;
  if (distanceRank) lead.distance = distanceRank;
  return {
    period: homeFields.period,
    periodStartDate: range.startDate,
    periodEndDate: range.endDate,
    me: homeFields.me,
    partner: homeFields.partner,
    lead,
    listWeightSeries: homeFields.listWeightSeries,
    listDistanceSeries: homeFields.listDistanceSeries,
    travelChallenge: homeFields.travelChallenge,
    weeklyResult,
  };
}
