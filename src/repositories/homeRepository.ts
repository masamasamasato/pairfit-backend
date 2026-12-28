// ホーム集計（GET /v1/home/summary）が使うデータアクセスのインターフェース。
// DynamoDB 実装に差し替えても、Service（Flow）側のコードは変えずに済むようにする。
// テストではモック実装を注入する。
import type { components } from "../generated/api-types";

export type Gender = components["schemas"]["Gender"];
export type ColorCode = components["schemas"]["ColorCode"];
export type CourseId = components["schemas"]["CourseId"];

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

export interface HomeRepository {
  findUser(userId: string): Promise<UserRecord | null>;
  /** ペア相手。未連携なら null */
  findPartner(userId: string): Promise<UserRecord | null>;
  /** 日付の古い順の体重記録 */
  listWeightLogs(userId: string): Promise<WeightLogRecord[]>;
  listWalkSessions(userId: string): Promise<WalkSessionRecord[]>;
  /** ホームのミニマップに表示中の旅チャレンジ。なければ null */
  findDisplayedTravelChallenge(pairId: string): Promise<TravelChallengeRecord | null>;
}
