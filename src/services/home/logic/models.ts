import type {
  CourseId, TravelChallengeRecord, WalkSessionRecord, WalkingDistanceRecord, WeightLogRecord,
} from "../../../repositories/models";
import { type MAP_LEADER_BY_NAME, type MAP_PERIOD_BY_NAME } from "../../../constants";

/** ホーム・パートナー向けのデータに生体重・BMI を入れないための制約 */
export type WithoutPrivateBodyData = Partial<Record<
  "weightKg" | "weight_kg" | "currentWeightKg" | "current_weight_kg" |
  "targetWeightKg" | "target_weight_kg" | "latestWeightKg" | "latest_weight_kg" |
  "bmi" | "heightCm" | "height_cm",
  never
>>;

export type Period = (typeof MAP_PERIOD_BY_NAME)[keyof typeof MAP_PERIOD_BY_NAME] | "last_week";
export type Leader = (typeof MAP_LEADER_BY_NAME)[keyof typeof MAP_LEADER_BY_NAME];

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
  listFirstDates: (string | null)[];
}
export type ResolvePeriodRangeOutput = DateRange;

export interface LatestWeightInput { listWeightLogs: WeightLogRecord[] }
export type LatestWeightOutput = number | null;

export interface CalcWeightChangeInput { listWeightLogs: WeightLogRecord[]; range: DateRange }
export type CalcWeightChangeOutput = number | null;

export interface CalcPeriodDistanceInput {
  listWalkSessions: WalkSessionRecord[];
  listWalkingDistances?: WalkingDistanceRecord[];
  range: DateRange;
}
export type CalcPeriodDistanceOutput = number;

export interface WeightLeadInput { meChange: number | null; partnerChange: number | null }
export type WeightLeadOutput = ({ leader: Leader; diffKg: number } & WithoutPrivateBodyData) | null;

export interface DistanceLeadInput { meKm: number; partnerKm: number | null }
export type DistanceLeadOutput = ({ leader: Leader | null; diffKm: number } & WithoutPrivateBodyData) | null;

export interface BuildWeightSeriesInput {
  listMeWeightLogs: WeightLogRecord[];
  listPartnerWeightLogs: WeightLogRecord[] | null;
  range: DateRange;
}
export type BuildWeightSeriesOutput = WeightSeriesPoint[];

export interface BuildDistanceSeriesInput {
  listMeWalkSessions: WalkSessionRecord[];
  listPartnerWalkSessions: WalkSessionRecord[] | null;
  listMeWalkingDistances?: WalkingDistanceRecord[];
  listPartnerWalkingDistances?: WalkingDistanceRecord[] | null;
  range: DateRange;
}
export type BuildDistanceSeriesOutput = DistanceSeriesPoint[];

// 旅チャレンジ
export interface BuildTravelProgressInput {
  challenge: TravelChallengeRecord | null;
  listMeWalkSessions: WalkSessionRecord[];
  listPartnerWalkSessions: WalkSessionRecord[] | null;
  listMeWalkingDistances?: WalkingDistanceRecord[];
  listPartnerWalkingDistances?: WalkingDistanceRecord[] | null;
}
export type BuildTravelProgressOutput = HomeTravelChallenge | null;
