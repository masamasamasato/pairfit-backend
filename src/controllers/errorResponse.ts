// Service 層のエラーを HTTP ステータスと OpenAPI のエラーレスポンスに変換する。
import type { components } from "../generated/api-types";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../services/errors";
import type { ToErrorResponseInput, ToErrorResponseOutput } from "./models";

export function toErrorResponse(input: ToErrorResponseInput): ToErrorResponseOutput {
  const { error } = input;
  let statusCode: number;
  let body: components["schemas"]["Error"];

  if (error instanceof ValidationError) {
    statusCode = 400;
    body = { code: error.code, message: error.message };
  } else if (error instanceof UnauthorizedError) {
    statusCode = 401;
    body = { code: error.code, message: error.message };
  } else if (error instanceof NotFoundError) {
    statusCode = 404;
    body = { code: error.code, message: error.message };
  } else if (error instanceof ConflictError) {
    statusCode = 409;
    body = { code: error.code, message: error.message };
  } else {
    console.error("想定外のエラーが発生しました。", error);
    statusCode = 500;
    body = {
      code: "INTERNAL_SERVER_ERROR",
      message: "サーバーでエラーが発生しました。時間をおいて再度お試しください。",
    };
  }

  return {
    statusCode,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}
