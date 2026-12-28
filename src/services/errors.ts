// 業務エラー。Service 層（Service / Flow）だけが投げる。
export abstract class ServiceError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** 入力値が不正 */
export class ValidationError extends ServiceError {
  constructor(message = "入力内容を確認してください。", code = "INVALID_REQUEST") {
    super(code, message);
  }
}

/** 認証情報がない */
export class UnauthorizedError extends ServiceError {
  constructor(message = "ログインが必要です。") {
    super("UNAUTHORIZED", message);
  }
}

/** 対象のデータがない */
export class NotFoundError extends ServiceError {
  constructor(message = "対象のデータが見つかりません。", code = "NOT_FOUND") {
    super(code, message);
  }
}

/** 既存のデータと競合する */
export class ConflictError extends ServiceError {
  constructor(message = "すでに登録されているデータと競合しています。", code = "CONFLICT") {
    super(code, message);
  }
}
