import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { HomeSummaryController } from "../src/controllers/homeSummaryController";
import { InMemoryHomeRepository } from "../src/repositories/inMemoryHomeRepository";
import { HomeSummaryService } from "../src/services/home/homeSummaryService";

function event(period?: string, sub: string | null = "usr_me"): APIGatewayProxyEventV2 {
  return {
    queryStringParameters: period ? { period } : undefined,
    requestContext: {
      authorizer: sub ? { jwt: { claims: { sub } } } : undefined,
    },
  } as unknown as APIGatewayProxyEventV2;
}

const controller = new HomeSummaryController(
  new HomeSummaryService(new InMemoryHomeRepository(), () => "2026-12-30"),
);

describe("HomeSummaryController", () => {
  it("period 省略時は week で 200 を返す", async () => {
    const res = await controller.getHomeSummary(event());
    assert.equal(res.statusCode, 200);
    const body = JSON.parse(res.body ?? "{}");
    assert.equal(body.period, "week");
    assert.equal(body.me.user_id, "usr_me");
  });

  it("period が不正なら 400", async () => {
    const res = await controller.getHomeSummary(event("year"));
    assert.equal(res.statusCode, 400);
  });

  it("JWT の sub がなければ 401", async () => {
    const res = await controller.getHomeSummary(event("week", null));
    assert.equal(res.statusCode, 401);
  });
});
