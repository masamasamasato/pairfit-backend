// Service 層と Flow 層の入力・出力。ドメインの値を camelCase で表す。
import type { ColorCode, Gender, UserRecord } from "../../repositories/models";
import type {
  DistanceLeadOutput, DistanceSeriesPoint, HomeTravelChallenge, Period,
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
