import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { GetHomeSummaryControllerInput } from "../src/controllers/models";
import { HomeSummaryController } from "../src/controllers/homeSummaryController";
import { InMemoryHomeRepository } from "../src/repositories/inMemoryHomeRepository";
import { HomeSummaryService } from "../src/services/home/homeSummaryService";

function event(period?: string, sub: string | null = "usr_me"): GetHomeSummaryControllerInput {
  return {
    queryStringParameters: period !== undefined ? { period } : undefined,
    requestContext: {
      authorizer: sub ? { jwt: { claims: { sub } } } : undefined,
    },
  } as unknown as GetHomeSummaryControllerInput;
}

const controller = new HomeSummaryController(
  new HomeSummaryService(new InMemoryHomeRepository(), () => "2026-12-30"),
);

class MissingUserRepository extends InMemoryHomeRepository {
  override async findUser() {
    return null;
  }
}

class ThrowingService extends HomeSummaryService {
  constructor(private readonly error: unknown) {
    super(new InMemoryHomeRepository());
  }
  override async getHomeSummary(): Promise<never> {
    throw this.error;
  }
}

describe("HomeSummaryController", () => {
  it("period 省略時は week で 200 を返し、OpenAPI の形式に変換する", async () => {
    const res = await controller.getHomeSummary(event());
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers["content-type"], "application/json");
    const body = JSON.parse(res.body);
    assert.equal(body.period, "week");
    assert.equal(body.period_start_date, "2026-12-28");
    assert.equal(body.period_end_date, "2026-12-30");
    assert.deepEqual(Object.keys(body), [
      "period",
      "period_start_date",
      "period_end_date",
      "me",
      "partner",
      "lead",
      "weight_series",
      "distance_series",
      "travel_challenge",
    ]);
    assert.equal(body.me.user_id, "usr_me");
    assert.doesNotMatch(res.body, /"(?:weight_kg|current_weight_kg|target_weight_kg|latest_weight_kg|bmi|height_cm|weightKg|currentWeightKg|targetWeightKg|latestWeightKg|heightCm)"/);
  });

  it("period が不正なら 400", async () => {
    const res = await controller.getHomeSummary(event("year"));
    assert.equal(res.statusCode, 400);
    assert.deepEqual(JSON.parse(res.body), {
      code: "INVALID_PERIOD",
      message: "period は week、month、start のいずれかを指定してください。",
    });
  });

  it("JWT の sub がなければ 401", async () => {
    const res = await controller.getHomeSummary(event("week", null));
    assert.equal(res.statusCode, 401);
    assert.deepEqual(JSON.parse(res.body), {
      code: "UNAUTHORIZED",
      message: "認証情報がありません。再度ログインしてください。",
    });
  });

  it("ユーザーがなければ 404", async () => {
    const missing = new HomeSummaryController(
      new HomeSummaryService(new MissingUserRepository(), () => "2026-12-30"),
    );
    const res = await missing.getHomeSummary(event());
    assert.equal(res.statusCode, 404);
    assert.deepEqual(JSON.parse(res.body), {
      code: "PROFILE_NOT_FOUND",
      message: "プロフィールがまだ登録されていません。",
    });
  });

  it("想定外の例外は 500 の汎用メッセージを返し、詳細はログにだけ出す", async (t) => {
    const error = new Error("内部のデータベース接続エラー");
    const log = t.mock.method(console, "error", () => {});
    const res = await new HomeSummaryController(new ThrowingService(error)).getHomeSummary(event());
    assert.equal(res.statusCode, 500);
    assert.equal(res.headers["content-type"], "application/json");
    assert.deepEqual(JSON.parse(res.body), {
      code: "INTERNAL_SERVER_ERROR",
      message: "サーバーでエラーが発生しました。時間をおいて再度お試しください。",
    });
    assert.equal(log.mock.callCount(), 1);
    assert.equal(log.mock.calls[0]?.arguments[1], error);
  });
});
