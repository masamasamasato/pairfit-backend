import type {
  CourseId, TravelChallengeRecord, WalkSessionRecord, WeightLogRecord,
} from "../../../repositories/models";

/** ホーム・パートナー向けのデータに生体重・BMI を入れないための制約 */
export type WithoutPrivateBodyData = Partial<Record<
  "weightKg" | "weight_kg" | "currentWeightKg" | "current_weight_kg" |
  "targetWeightKg" | "target_weight_kg" | "latestWeightKg" | "latest_weight_kg" |
  "bmi" | "heightCm" | "height_cm",
  never
>>;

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
export interface CalculateBodyStageInput {
  currentWeightKg: number | null;
  heightCm: number | null;
  targetWeightKg: number | null;
}
export type CalculateBodyStageOutput = number;

// 期間・差分・グラフ
export interface TodayInJstInput { now?: Date }
export type TodayInJstOutput = string;

export interface ResolvePeriodRangeInput {
  period: Period;
  today: string;
  listFirstRecordDates: (string | null)[];
}
export type ResolvePeriodRangeOutput = DateRange;

export interface LatestWeightInput { listWeightLogs: WeightLogRecord[] }
export type LatestWeightOutput = number | null;

export interface WeightChangeInPeriodInput { listWeightLogs: WeightLogRecord[]; range: DateRange }
export type WeightChangeInPeriodOutput = number | null;

export interface DistanceInPeriodKmInput { listWalkSessions: WalkSessionRecord[]; range: DateRange }
export type DistanceInPeriodKmOutput = number;

export interface WeightLeadInput { meChange: number | null; partnerChange: number | null }
export type WeightLeadOutput = ({ leader: Leader; diffKg: number } & WithoutPrivateBodyData) | null;

export interface DistanceLeadInput { meKm: number; partnerKm: number | null }
export type DistanceLeadOutput = ({ leader: Leader; diffKm: number } & WithoutPrivateBodyData) | null;

export interface BuildWeightSeriesInput {
  listMeWeightLogs: WeightLogRecord[];
  listPartnerWeightLogs: WeightLogRecord[] | null;
  range: DateRange;
}
export type BuildWeightSeriesOutput = WeightSeriesPoint[];

export interface BuildDistanceSeriesInput {
  listMeWalkSessions: WalkSessionRecord[];
  listPartnerWalkSessions: WalkSessionRecord[] | null;
  range: DateRange;
}
export type BuildDistanceSeriesOutput = DistanceSeriesPoint[];

// 旅チャレンジ
export interface BuildHomeTravelChallengeInput {
  challenge: TravelChallengeRecord | null;
  listMeWalkSessions: WalkSessionRecord[];
  listPartnerWalkSessions: WalkSessionRecord[] | null;
}
export type BuildHomeTravelChallengeOutput = HomeTravelChallenge | null;
