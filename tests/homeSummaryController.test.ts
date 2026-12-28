import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { HomeSummaryController } from "../src/controllers/homeSummaryController";
import { InMemoryHomeRepository } from "../src/repositories/inMemoryHomeRepository";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../src/services/errors";
import { HomeSummaryService } from "../src/services/home/homeSummaryService";

function event(period?: string, sub: string | null = "usr_me"): APIGatewayProxyEventV2 {
  return {
    queryStringParameters: period !== undefined ? { period } : undefined,
    requestContext: {
      authorizer: sub ? { jwt: { claims: { sub } } } : undefined,
    },
  } as unknown as APIGatewayProxyEventV2;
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
    assert.deepEqual(Object.keys(body.me), [
      "user_id",
      "body_stage",
      "weight_change_kg",
      "distance_km",
      "name",
      "gender",
      "color_code",
    ]);
    assert.equal(body.me.user_id, "usr_me");
    assert.deepEqual(Object.keys(body.lead.weight), ["leader", "diff_kg"]);
    assert.deepEqual(Object.keys(body.lead.distance), ["leader", "diff_km"]);
    assert.deepEqual(Object.keys(body.weight_series[0]), [
      "date",
      "me_change_kg",
      "partner_change_kg",
    ]);
    assert.deepEqual(Object.keys(body.distance_series[0]), [
      "date",
      "me_distance_km",
      "partner_distance_km",
    ]);
    assert.deepEqual(Object.keys(body.travel_challenge), [
      "course_id",
      "course_name",
      "displayed",
      "total_distance_km",
      "me_total_distance_km",
      "partner_total_distance_km",
      "distance_diff_km",
      "next_checkpoint",
    ]);
    assert.deepEqual(Object.keys(body.travel_challenge.next_checkpoint), ["name", "remaining_km"]);
    assert.doesNotMatch(res.body, /"(?:weight_kg|current_weight_kg|target_weight_kg|latest_weight_kg|bmi|height_cm|weightKg|currentWeightKg|targetWeightKg|latestWeightKg|heightCm)"/);
  });

  it("period が不正なら 400", async () => {
    const res = await controller.getHomeSummary(event("year"));
    assert.equal(res.statusCode, 400);
    assert.deepEqual(JSON.parse(res.body), {
      code: "INVALID_REQUEST",
      message: "period は week、month、start のいずれかを指定してください。",
    });
  });

  it("JWT の sub がなければ 401", async () => {
    const res = await controller.getHomeSummary(event("week", null));
    assert.equal(res.statusCode, 401);
    assert.deepEqual(JSON.parse(res.body), {
      code: "UNAUTHORIZED",
      message: "ログインが必要です。",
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
      message: "ユーザーが見つかりません。",
    });
  });

  const cases = [
    { name: "ValidationError", error: new ValidationError("入力エラー"), status: 400, code: "INVALID_REQUEST" },
    { name: "UnauthorizedError", error: new UnauthorizedError("入力エラー"), status: 401, code: "UNAUTHORIZED" },
    { name: "NotFoundError", error: new NotFoundError("入力エラー", "PROFILE_NOT_FOUND"), status: 404, code: "PROFILE_NOT_FOUND" },
    { name: "ConflictError", error: new ConflictError("入力エラー"), status: 409, code: "CONFLICT" },
  ];
  for (const c of cases) {
    it("Service の " + c.name + " を " + c.status + " に変換する", async () => {
      const res = await new HomeSummaryController(new ThrowingService(c.error)).getHomeSummary(event());
      assert.equal(res.statusCode, c.status);
      assert.equal(res.headers["content-type"], "application/json");
      assert.deepEqual(JSON.parse(res.body), { code: c.code, message: "入力エラー" });
    });
  }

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
