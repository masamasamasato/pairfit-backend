// Logic 層の入力・出力。計算結果だけを表し、HTTP や OpenAPI には依存しない。
import type {
  CheckpointRecord, CourseId, TravelChallengeRecord, WalkSessionRecord, WeightLogRecord,
} from "../../../repositories/models";

/** ホーム・パートナー向けのデータに生体重・BMI を入れないための制約 */
export type WithoutPrivateBodyData = {
  weightKg?: never;
  weight_kg?: never;
  currentWeightKg?: never;
  current_weight_kg?: never;
  targetWeightKg?: never;
  target_weight_kg?: never;
  latestWeightKg?: never;
  latest_weight_kg?: never;
  bmi?: never;
  heightCm?: never;
  height_cm?: never;
};

export type Period = "week" | "month" | "start";
export type Leader = "me" | "partner" | "tie";

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

export interface WeightSeriesPoint extends WithoutPrivateBodyData {
  date: string;
  meChangeKg: number | null;
  partnerChangeKg: number | null;
}

export interface DistanceSeriesPoint extends WithoutPrivateBodyData {
  date: string;
  meDistanceKm: number;
  partnerDistanceKm: number | null;
}

export interface Position {
  lat: number;
  lng: number;
}

export interface NextCheckpoint extends WithoutPrivateBodyData {
  name: string;
  remainingKm: number;
}

export interface HomeTravelChallenge extends WithoutPrivateBodyData {
  courseId: CourseId;
  courseName: string;
  displayed: boolean;
  totalDistanceKm: number;
  meTotalDistanceKm: number;
  partnerTotalDistanceKm: number | null;
  distanceDiffKm: number | null;
  nextCheckpoint: NextCheckpoint | null;
}

// 体型ステージ
export interface CalculateBmiInput { weightKg: number; heightCm: number }
export type CalculateBmiOutput = number;

export interface BodyStageFromBmiInput { bmi: number }
export type BodyStageFromBmiOutput = number;

export interface CalculateBodyStageInput {
  currentWeightKg: number | null;
  heightCm: number | null;
  targetWeightKg: number | null;
}
export type CalculateBodyStageOutput = number;

// 期間・差分・グラフ
export interface Round1Input { value: number }
export type Round1Output = number;

export interface TodayInJstInput { now?: Date }
export type TodayInJstOutput = string;

export interface EachDateInput { range: DateRange }
export type EachDateOutput = string[];

export interface WalkDateJstInput { startedAt: string }
export type WalkDateJstOutput = string;

export interface ResolvePeriodRangeInput {
  period: Period;
  today: string;
  firstRecordDates: (string | null)[];
}
export type ResolvePeriodRangeOutput = DateRange;

export interface LatestWeightOnOrBeforeInput { logs: WeightLogRecord[]; date: string }
export type LatestWeightOnOrBeforeOutput = number | null;

export interface LatestWeightInput { logs: WeightLogRecord[] }
export type LatestWeightOutput = number | null;

export interface WeightChangeInPeriodInput { logs: WeightLogRecord[]; range: DateRange }
export type WeightChangeInPeriodOutput = number | null;

export interface DistanceInPeriodKmInput { walks: WalkSessionRecord[]; range: DateRange }
export type DistanceInPeriodKmOutput = number;

export interface WeightLeadInput { meChange: number | null; partnerChange: number | null }
export type WeightLeadOutput = ({ leader: Leader; diffKg: number } & WithoutPrivateBodyData) | null;

export interface DistanceLeadInput { meKm: number; partnerKm: number | null }
export type DistanceLeadOutput = ({ leader: Leader; diffKm: number } & WithoutPrivateBodyData) | null;

export interface BuildWeightSeriesInput {
  meLogs: WeightLogRecord[];
  partnerLogs: WeightLogRecord[] | null;
  range: DateRange;
}
export type BuildWeightSeriesOutput = WeightSeriesPoint[];

export interface BuildDistanceSeriesInput {
  meWalks: WalkSessionRecord[];
  partnerWalks: WalkSessionRecord[] | null;
  range: DateRange;
}
export type BuildDistanceSeriesOutput = DistanceSeriesPoint[];

// 旅チャレンジ
export interface TotalWalkDistanceKmInput { walks: WalkSessionRecord[] }
export type TotalWalkDistanceKmOutput = number;

export interface ProgressRateInput { totalKm: number; courseKm: number }
export type ProgressRateOutput = number;

export interface NextCheckpointInput { checkpoints: CheckpointRecord[]; myTotalKm: number }
export type NextCheckpointOutput = NextCheckpoint | null;

export interface CurrentPositionInput { route: Position[] | null; rate: number }
export type CurrentPositionOutput = Position | null;

export interface BuildHomeTravelChallengeInput {
  challenge: TravelChallengeRecord | null;
  meWalks: WalkSessionRecord[];
  partnerWalks: WalkSessionRecord[] | null;
}
export type BuildHomeTravelChallengeOutput = HomeTravelChallenge | null;
