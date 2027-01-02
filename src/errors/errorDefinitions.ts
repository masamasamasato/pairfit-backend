// API が返すエラーの一覧。Service 層は throw new ServiceError("PROFILE_NOT_FOUND") のように投げる。
export const MAP_ERROR_BY_CODE = {
  // 共通エラー
  INVALID_REQUEST: { status: 400, message: "入力内容を確認してください。" },
  INVALID_PERIOD: { status: 400, message: "period は week、month、start、last_week のいずれかを指定してください。" },
  UNAUTHORIZED: { status: 401, message: "認証情報がありません。再度ログインしてください。" },
  PROFILE_NOT_FOUND: { status: 404, message: "プロフィールがまだ登録されていません。" },
  NOT_FOUND: { status: 404, message: "対象のデータが見つかりません。" },
  CONFLICT: { status: 409, message: "すでに登録されているデータと競合しています。" },
  INTERNAL_SERVER_ERROR: { status: 500, message: "サーバーでエラーが発生しました。時間をおいて再度お試しください。" },

  // OpenAPI に定義済みで、該当 API の実装後に使うエラー
  PAIR_NOT_FOUND: { status: 404, message: "ペア連携がありません。" },
  ALREADY_PAIRED: { status: 400, message: "すでにパートナーと連携しています。" },
  INVALID_INVITE_CODE: { status: 400, message: "招待コードが正しくないか、有効期限が切れています。" },
  INVITE_CODE_NOT_FOUND: { status: 404, message: "招待コードが見つかりません。" },
  INVALID_WEIGHT: { status: 400, message: "体重は 0.1kg 単位で入力してください。" },
  INVALID_WALKING_DISTANCE: { status: 400, message: "歩行距離は 0.1km 単位で入力してください。" },
  WEEKLY_RESULT_CLOSED: { status: 409, message: "先週の距離は確定のあとでは登録も上書きもできません。" },
  WEIGHT_LOG_NOT_FOUND: { status: 404, message: "指定した日の体重記録が見つかりません。" },
  WALK_NOT_FOUND: { status: 404, message: "散歩記録が見つかりません。" },
  SPOT_NOT_FOUND: { status: 404, message: "スポットが見つかりません。" },
  UNSUPPORTED_CONTENT_TYPE: { status: 400, message: "対応していないファイル形式です。" },
  COURSE_NOT_FOUND: { status: 404, message: "指定したコースが見つかりません。" },
  APPLE_AUTHORIZATION_CODE_REQUIRED: { status: 400, message: "Apple の確認が必要です。もう一度削除してください。" },
  APPLE_AUTHORIZATION_CODE_INVALID: { status: 400, message: "Apple の確認に失敗しました。もう一度削除してください。" },
  APPLE_SUBJECT_MISMATCH: { status: 400, message: "Apple の確認がこのアカウントと一致しません。" },
  APPLE_REVOKE_FAILED: { status: 500, message: "アカウントを削除できませんでした。時間をおいて再度お試しください。" },
  ACCOUNT_DELETED: { status: 401, message: "このアカウントは削除されています。" },
  ACCOUNT_DELETION_NOT_FOUND: { status: 404, message: "削除の状態が見つかりません。" },
  ACCOUNT_DELETION_IN_PROGRESS: { status: 409, message: "アカウントを削除しています。しばらくしてから再度お試しください。" },
  PHOTO_KEY_DELETED: { status: 400, message: "削除された写真は登録できません。" },
} as const;

export type ErrorCode = keyof typeof MAP_ERROR_BY_CODE;

export class ServiceError extends Error {
  constructor(public readonly code: ErrorCode) {
    super(MAP_ERROR_BY_CODE[code].message);
    this.name = "ServiceError";
  }
}
