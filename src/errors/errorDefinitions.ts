// API が返すエラーの一覧。Service 層（Service / Flow）はキーを指定して投げる。
// 例：throw new ServiceError("PROFILE_NOT_FOUND");
export const ERRORS = {
  // 共通エラー
  /** 入力値が不正 */
  INVALID_REQUEST: {
    status: 400,
    message: "入力内容を確認してください。",
  },
  /** ホーム集計の period が week、month、start のいずれでもない */
  INVALID_PERIOD: {
    status: 400,
    message: "period は week、month、start のいずれかを指定してください。",
  },
  /** JWT がない、または JWT の sub がない */
  UNAUTHORIZED: {
    status: 401,
    message: "認証情報がありません。再度ログインしてください。",
  },
  /** プロフィールが未登録 */
  PROFILE_NOT_FOUND: {
    status: 404,
    message: "プロフィールがまだ登録されていません。",
  },
  /** 対象のデータがない（汎用） */
  NOT_FOUND: {
    status: 404,
    message: "対象のデータが見つかりません。",
  },
  /** 既存のデータと競合する（汎用） */
  CONFLICT: {
    status: 409,
    message: "すでに登録されているデータと競合しています。",
  },
  /** 想定外の例外。詳細はログにだけ出力する */
  INTERNAL_SERVER_ERROR: {
    status: 500,
    message: "サーバーでエラーが発生しました。時間をおいて再度お試しください。",
  },

  // OpenAPI に定義済みで、該当 API の実装後に使うエラー
  /** ペア連携がない */
  PAIR_NOT_FOUND: {
    status: 404,
    message: "ペア連携がありません。",
  },
  /** ペア連携済みのユーザーが招待コードを発行しようとした */
  ALREADY_PAIRED: {
    status: 400,
    message: "すでにパートナーと連携しています。",
  },
  /** 招待コードが不正、または有効期限切れ */
  INVALID_INVITE_CODE: {
    status: 400,
    message: "招待コードが正しくないか、有効期限が切れています。",
  },
  /** 招待コードが見つからない */
  INVITE_CODE_NOT_FOUND: {
    status: 404,
    message: "招待コードが見つかりません。",
  },
  /** 体重の入力値が不正 */
  INVALID_WEIGHT: {
    status: 400,
    message: "体重は 0.1kg 単位で入力してください。",
  },
  /** 指定した日の体重記録がない */
  WEIGHT_LOG_NOT_FOUND: {
    status: 404,
    message: "指定した日の体重記録が見つかりません。",
  },
  /** 散歩記録がない */
  WALK_NOT_FOUND: {
    status: 404,
    message: "散歩記録が見つかりません。",
  },
  /** スポットがない */
  SPOT_NOT_FOUND: {
    status: 404,
    message: "スポットが見つかりません。",
  },
  /** 対応していないファイル形式 */
  UNSUPPORTED_CONTENT_TYPE: {
    status: 400,
    message: "対応していないファイル形式です。",
  },
  /** 旅チャレンジのコースがない */
  COURSE_NOT_FOUND: {
    status: 404,
    message: "指定したコースが見つかりません。",
  },
} as const;

/** キーがそのまま API の返すエラーコードになる */
export type ErrorCode = keyof typeof ERRORS;

/** 業務エラー。Service 層（Service / Flow）だけが投げる */
export class ServiceError extends Error {
  constructor(public readonly code: ErrorCode) {
    super(ERRORS[code].message);
    this.name = "ServiceError";
  }
}
