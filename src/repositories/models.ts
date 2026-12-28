// Repository 層の入力・出力と保存データ。HTTP や OpenAPI には依存しない。

export type Gender = "female" | "male" | "other";
export type ColorCode = "#C25934" | "#3A668C" | "#3D6E5E" | "#B85572" | "#C3882E" | "#6B5A8E";
export type CourseId = "kanto" | "japan" | "world";

/** Users テーブルの1件（本人向けの値。生体重はここには持たず、体重記録から求める） */
export interface UserRecord {
  userId: string;
  name?: string;
  gender?: Gender;
  colorCode?: ColorCode;
  heightCm: number | null;
  targetWeightKg: number | null;
  pairId: string | null;
}

/** WeightLogs テーブルの1件 */
export interface WeightLogRecord {
  recordedDate: string; // YYYY-MM-DD
  weightKg: number;
}

/** WalkSessions テーブルの1件 */
export interface WalkSessionRecord {
  startedAt: string; // ISO 8601
  distanceM: number;
}

export interface CheckpointRecord {
  name: string;
  distanceKm: number; // スタートからの距離
}

/** TravelChallenges テーブルの表示中コース */
export interface TravelChallengeRecord {
  courseId: CourseId;
  courseName: string;
  displayed: boolean;
  totalDistanceKm: number;
  checkpoints: CheckpointRecord[];
}

export interface FindUserInput { userId: string }
export type FindUserOutput = UserRecord | null;

export interface FindPartnerInput { userId: string }
export type FindPartnerOutput = UserRecord | null;

export interface ListWeightLogsInput { userId: string }
export type ListWeightLogsOutput = WeightLogRecord[];

export interface ListWalkSessionsInput { userId: string }
export type ListWalkSessionsOutput = WalkSessionRecord[];

export interface FindDisplayedTravelChallengeInput { pairId: string }
export type FindDisplayedTravelChallengeOutput = TravelChallengeRecord | null;
