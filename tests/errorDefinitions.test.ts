import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { HomeSummaryController } from "../src/controllers/homeSummaryController";
import { ERRORS, ServiceError, type ErrorCode } from "../src/errors/errorDefinitions";
import { InMemoryHomeRepository } from "../src/repositories/inMemoryHomeRepository";
import { HomeSummaryService } from "../src/services/home/homeSummaryService";

const event = {
  requestContext: { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
} as unknown as APIGatewayProxyEventV2;

class ThrowingService extends HomeSummaryService {
  constructor(private readonly error: unknown) {
    super(new InMemoryHomeRepository());
  }
  override async getHomeSummary(): Promise<never> {
    throw this.error;
  }
}

const expected: Record<ErrorCode, { status: number; message: string }> = {
  INVALID_REQUEST: { status: 400, message: "入力内容を確認してください。" },
  INVALID_PERIOD: { status: 400, message: "period は week、month、start のいずれかを指定してください。" },
  UNAUTHORIZED: { status: 401, message: "認証情報がありません。再度ログインしてください。" },
  PROFILE_NOT_FOUND: { status: 404, message: "プロフィールがまだ登録されていません。" },
  NOT_FOUND: { status: 404, message: "対象のデータが見つかりません。" },
  CONFLICT: { status: 409, message: "すでに登録されているデータと競合しています。" },
  INTERNAL_SERVER_ERROR: { status: 500, message: "サーバーでエラーが発生しました。時間をおいて再度お試しください。" },
  PAIR_NOT_FOUND: { status: 404, message: "ペア連携がありません。" },
  ALREADY_PAIRED: { status: 400, message: "すでにパートナーと連携しています。" },
  INVALID_INVITE_CODE: { status: 400, message: "招待コードが正しくないか、有効期限が切れています。" },
  INVITE_CODE_NOT_FOUND: { status: 404, message: "招待コードが見つかりません。" },
  INVALID_WEIGHT: { status: 400, message: "体重は 0.1kg 単位で入力してください。" },
  WEIGHT_LOG_NOT_FOUND: { status: 404, message: "指定した日の体重記録が見つかりません。" },
  WALK_NOT_FOUND: { status: 404, message: "散歩記録が見つかりません。" },
  SPOT_NOT_FOUND: { status: 404, message: "スポットが見つかりません。" },
  UNSUPPORTED_CONTENT_TYPE: { status: 400, message: "対応していないファイル形式です。" },
  COURSE_NOT_FOUND: { status: 404, message: "指定したコースが見つかりません。" },
};

describe("エラー定義", () => {
  for (const code of Object.keys(ERRORS) as ErrorCode[]) {
    it(code + " を定義どおりのステータス・code・message に変換する", async () => {
      const error = new ServiceError(code);
      assert.equal(error.code, code);
      assert.equal(error.message, ERRORS[code].message);

      const res = await new HomeSummaryController(new ThrowingService(error)).getHomeSummary(event);
      assert.equal(res.statusCode, expected[code].status);
      assert.equal(res.headers["content-type"], "application/json");
      assert.deepEqual(JSON.parse(res.body), {
        code,
        message: expected[code].message,
      });
    });
  }

  it("OpenAPI のエラー例の code と message がエラー定義と一致する", () => {
    const yaml = readFileSync(resolve(__dirname, "../openapi/openapi.yaml"), "utf8");
    const examples = [...yaml.matchAll(/^\s*code:\s*["']?([A-Z][A-Z0-9_]*)["']?\s*\r?\n\s*message:\s*(.+?)\s*$/gm)];
    assert.equal(examples.length, 13);
    for (const example of examples) {
      const code = example[1]!;
      assert.ok(Object.hasOwn(ERRORS, code), "エラー定義にない code: " + code);
      const message = example[2]!.replace(/^["']|["']$/g, "");
      assert.equal(ERRORS[code as ErrorCode].message, message, code);
    }
  });

  it("定義済みエラーに似たオブジェクトの例外も 500 として扱う", async (t) => {
    const error = { code: "PROFILE_NOT_FOUND", message: "内部情報" };
    const log = t.mock.method(console, "error", () => {});
    const res = await new HomeSummaryController(new ThrowingService(error)).getHomeSummary(event);
    assert.equal(res.statusCode, 500);
    assert.deepEqual(JSON.parse(res.body), {
      code: "INTERNAL_SERVER_ERROR",
      message: ERRORS.INTERNAL_SERVER_ERROR.message,
    });
    assert.equal(log.mock.callCount(), 1);
  });

  it("定義にないエラーコードは型エラーになる", () => {
    const create = () => {
      // @ts-expect-error 存在しないエラーコードは指定できない
      return new ServiceError("PROFILE_NOT_FOND");
    };
    assert.equal(typeof create, "function");
  });
});
