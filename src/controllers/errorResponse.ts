// Service 層のエラーを HTTP ステータスと OpenAPI のエラーレスポンスに変換する。
import { ERRORS, ServiceError, type ErrorCode } from "../errors/errorDefinitions";
import type { components } from "../generated/api-types";
import type { ToErrorResponseInput, ToErrorResponseOutput } from "./models";

export function toErrorResponse(input: ToErrorResponseInput): ToErrorResponseOutput {
  const { error } = input;
  let code: ErrorCode;
  if (error instanceof ServiceError) {
    code = error.code;
  } else {
    console.error("想定外のエラーが発生しました。", error);
    code = "INTERNAL_SERVER_ERROR";
  }
  const definition = ERRORS[code];
  const body: components["schemas"]["Error"] = {
    code,
    message: definition.message,
  };

  return {
    statusCode: definition.status,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}
