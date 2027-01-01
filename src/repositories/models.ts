// Repository 層の入力・出力と保存データ。HTTP や OpenAPI には依存しない。

export type Gender = "female" | "male" | "other";
export type ColorCode = "#C25934" | "#3A668C" | "#3D6E5E" | "#B85572" | "#C3882E" | "#6B5A8E";
export type CourseId = "kanto" | "japan" | "world";
export type PairStatus = "none" | "invited" | "paired";

/** Users テーブルの1件（本人向けの値。生体重はここには持たず、体重記録から求める） */
export interface UserRecord {
  userId: string;
  name?: string;
  gender?: Gender;
  colorCode?: ColorCode;
  area?: string | null;
  heightCm: number | null;
  targetWeightKg: number | null;
  pairId: string | null;
}

/** Pairs テーブルの1件 */
export interface PairRecord {
  pairId: string;
  userAId: string;
  userBId: string | null;
  inviteCode: string | null;
  expiresAt: string | null;
  createdAt: string;
}

/** WeightLogs テーブルの1件 */
export interface WeightLogRecord {
  recordedDate: string; // YYYY-MM-DD
  weightKg: number;
  updatedAt?: string; // ISO 8601
}

/** WalkSessions テーブルの1件 */
export interface WalkSessionRecord {
  walkId?: string;
  title?: string | null;
  startedAt: string; // ISO 8601
  endedAt?: string; // ISO 8601
  receivedAt?: string; // ISO 8601。届いた時刻
  distanceM: number;
  durationSec?: number;
  routeGeojson?: {
    type: "LineString";
    coordinates: [number, number][];
  };
}

/** 歩行距離の1件 */
export interface WalkingDistanceRecord {
  recordedDate: string;
  distanceKm: number;
  receivedAt: string;
}

/** ペアの成立と終了 */
export interface PairMembershipRecord {
  userId: string;
  partnerUserId: string;
  pairedAt: string;
  endedAt: string | null;
  endReason: "unpaired" | "partner_deleted" | null;
}

/** 確定した週の勝敗 */
export interface WeeklyResultRecord {
  userId: string;
  weekStart: string;
  weeklyResult: "me" | "partner" | "tie" | "none";
  myDistanceKm: number;
  partnerDistanceKm: number | null;
  finalizedAt: string;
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

export interface FindChallengeInput { pairId: string }
export type FindChallengeOutput = TravelChallengeRecord | null;

// プロフィール管理（MeRepository）の入出力
export interface FindPairByUserInput { userId: string }
export type FindPairByUserOutput = PairRecord | null;

export interface SaveUserInput { user: UserRecord }
export type SaveUserOutput = UserRecord;

export interface SaveWeightLogInput {
  userId: string;
  weightLog: WeightLogRecord;
}
export type SaveWeightLogOutput = WeightLogRecord;

export interface DeleteAllWeightLogsInput { userId: string }
export type DeleteAllWeightLogsOutput = number;

export interface DeleteAllWalkSessionsInput { userId: string }
export type DeleteAllWalkSessionsOutput = number;

export interface ResetTravelChallengesInput { userId: string }
export type ResetTravelChallengesOutput = boolean;

export interface ListUserWalkSessionsInput { userId: string }
export type ListUserWalkSessionsOutput = WalkSessionRecord[];

// ペア管理（PairRepository）の入出力
export interface FindPairByInviteCodeInput { inviteCode: string }
export type FindPairByInviteCodeOutput = PairRecord | null;

export interface SavePairInput { pair: PairRecord }
export type SavePairOutput = PairRecord;

export interface DeletePairInput { pairId: string }
export type DeletePairOutput = boolean;

export interface UpdateUserPairIdInput { userId: string; pairId: string | null }
export type UpdateUserPairIdOutput = void;

// 体重削除（WeightRepository）の入出力
export interface DeleteWeightLogInput {
  userId: string;
  recordedDate: string;
}
export type DeleteWeightLogOutput = boolean;

/** Spots テーブルの1件 */
export interface SpotRecord {
  spotId: string;
  pairId: string;
  createdByUserId: string;
  name: string;
  lat: number;
  lng: number;
  memo: string | null;
  walkId: string | null;
  createdAt: string;
  listPhotoS3Keys: string[];
}

export interface ListSpotsByScopeInput { scopeId: string }
export type ListSpotsByScopeOutput = SpotRecord[];

export interface BuildMediaUrlInput { s3Key: string }
export type BuildMediaUrlOutput = string;

// 散歩登録（WalkRepository）の入出力
export interface SaveWalkSessionInput {
  userId: string;
  walk: WalkSessionRecord;
}
export type SaveWalkSessionOutput = WalkSessionRecord;

export interface LinkSpotsToWalkInput {
  scopeId: string;
  walkId: string;
  listSpotIds: string[];
}
export type LinkSpotsToWalkOutput = SpotRecord[];

export interface AddWalkDistanceToTravelInput {
  scopeId: string;
  userId: string;
  deltaDistanceM: number;
}
export type AddWalkDistanceToTravelOutput = void;

// 散歩詳細取得（WalkRepository）の入出力
export interface FindWalkSessionInput {
  userId: string;
  walkId: string;
}
export type FindWalkSessionOutput = WalkSessionRecord | null;

export interface ListSpotsByWalkInput {
  scopeId: string;
  walkId: string;
}
export type ListSpotsByWalkOutput = SpotRecord[];

// 散歩記録削除（WalkRepository）の入出力
export interface DeleteWalkSessionInput {
  userId: string;
  scopeId: string;
  walkId: string;
}
export type DeleteWalkSessionOutput = WalkSessionRecord | null;

// スポット登録（SpotRepository）の入出力
export interface SaveSpotInput {
  scopeId: string;
  spot: SpotRecord;
}
export type SaveSpotOutput = SpotRecord;

// スポット取得（SpotRepository）の入出力
export interface FindSpotByScopeInput {
  scopeId: string;
  spotId: string;
}
export type FindSpotByScopeOutput = SpotRecord | null;

export interface UpdateSpotByScopeInput {
  scopeId: string;
  spotId: string;
  patch: {
    name?: string;
    memo?: string | null;
    listPhotoS3Keys?: string[];
  };
}
export type UpdateSpotByScopeOutput = SpotRecord | null;

// スポット削除（SpotRepository）の入出力
export interface DeleteSpotByScopeInput {
  scopeId: string;
  spotId: string;
}
export type DeleteSpotByScopeOutput = boolean;

// 署名付きアップロードURL（MediaStorageRepository）の入出力
export interface CreatePresignedUploadUrlInput {
  s3Key: string;
  contentType: string;
  expiresInSec: number;
}
export type CreatePresignedUploadUrlOutput = string;

export type TravelChallengeStatus = "not_started" | "in_progress" | "completed";

/** TravelChallenges テーブルの1コース状態 */
export interface TravelChallengeStateRecord {
  scopeId: string;
  courseId: CourseId;
  status: TravelChallengeStatus;
  displayed: boolean;
  startedAt: string | null;
  mapDistanceKmByUserId: Record<string, number>;
}

export interface ListTravelStatesByScopeInput { scopeId: string }
export type ListTravelStatesByScopeOutput = TravelChallengeStateRecord[];

// 旅チャレンジ選択（TravelChallengeRepository）の入出力
export interface SaveTravelStatesByScopeInput {
  scopeId: string;
  listStates: TravelChallengeStateRecord[];
}
export type SaveTravelStatesByScopeOutput = void;

export interface ActivateTravelChallengeInput {
  scopeId: string;
  courseId: CourseId;
  now: string;
}
export type ActivateTravelChallengeOutput = TravelChallengeStateRecord;
