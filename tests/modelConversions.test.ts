import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import {
  toErrorResponse,
  toGetHomeSummaryControllerOutput,
  toGetHomeSummaryServiceInput,
  toHomeMemberResponse,
  toHomeSummaryResponse,
} from "../src/controllers/models";
import { ServiceError } from "../src/errors/errorDefinitions";
import { InMemoryHomeRepository } from "../src/repositories/inMemoryHomeRepository";
import type { UserRecord } from "../src/repositories/models";
import { HomeSummaryService } from "../src/services/home/homeSummaryService";
import {
  toGetHomeSummaryFlowOutput,
  toHomeMember,
  toHomeSummaryLead,
} from "../src/services/home/models";

const user: UserRecord = {
  userId: "usr_me",
  name: "あなた",
  gender: "male",
  colorCode: "#3A668C",
  heightCm: 172,
  targetWeightKg: 64,
  pairId: "pair_01",
};

const service = new HomeSummaryService(new InMemoryHomeRepository(), () => "2026-12-30");

describe("層をまたぐデータ変換", () => {
  it("HTTP イベントの JWT とクエリを検証せず Service の入力にする", () => {
    const event = {
      queryStringParameters: { period: "year" },
      requestContext: { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    } as unknown as APIGatewayProxyEventV2;
    assert.deepEqual(toGetHomeSummaryServiceInput(event), { userId: "usr_me", period: "year" });
    assert.deepEqual(
      toGetHomeSummaryServiceInput({} as APIGatewayProxyEventV2),
      { userId: undefined, period: undefined },
    );
  });

  it("Service の出力を HTTP レスポンスの 200 と JSON にする", async () => {
    const summary = await service.getHomeSummary({ userId: "usr_me", period: "week" });
    const body = toHomeSummaryResponse(summary);
    assert.equal(body.period_start_date, summary.periodStartDate);
    assert.deepEqual(body.me, toHomeMemberResponse(summary.me));
    assert.deepEqual(toGetHomeSummaryControllerOutput(summary), {
      statusCode: 200,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  });

  it("パートナーがいない場合は null のままレスポンスにする", async () => {
    const summary = await service.getHomeSummary({ userId: "usr_me" });
    const body = toHomeSummaryResponse({
      ...summary,
      partner: null,
      lead: {},
      travelChallenge: null,
    });
    assert.equal(body.partner, null);
    assert.deepEqual(body.lead, {});
    assert.equal(body.travel_challenge, null);
  });

  it("ユーザー記録からホーム用の比較情報を作り、非公開のデータを含めない", () => {
    const withPrivate = { ...user, weightKg: 68, bmi: 23 };
    const member = toHomeMember({
      user: withPrivate,
      bodyStage: 5,
      weightChangeKg: -1,
      distanceKm: 2,
    });
    assert.deepEqual(JSON.parse(JSON.stringify(member)), {
      userId: "usr_me",
      bodyStage: 5,
      weightChangeKg: -1,
      distanceKm: 2,
      name: "あなた",
      gender: "male",
      colorCode: "#3A668C",
    });
    assert.deepEqual(toHomeMemberResponse({ ...member, ...{ weightKg: 68, bmi: 23 } } as unknown as typeof member), {
      user_id: "usr_me",
      body_stage: 5,
      weight_change_kg: -1,
      distance_km: 2,
      name: "あなた",
      gender: "male",
      color_code: "#3A668C",
    });
    assert.deepEqual(
      toHomeMember({
        user: { userId: "usr_x", heightCm: null, targetWeightKg: null, pairId: null },
        bodyStage: 5,
        weightChangeKg: null,
        distanceKm: 0,
      }),
      { userId: "usr_x", bodyStage: 5, weightChangeKg: null, distanceKm: 0 },
    );
  });

  it("Repository と Logic の結果から Flow の出力を作り、パートナーがいなければ null にする", async () => {
    const summary = await service.getHomeSummary({ userId: "usr_me", period: "week" });
    const lead = toHomeSummaryLead({
      weight: { leader: "me", diffKg: 1 },
      distance: null,
    });
    assert.deepEqual(lead, { weight: { leader: "me", diffKg: 1 } });
    const input = {
      period: summary.period,
      range: { startDate: "2026-12-28", endDate: "2026-12-30" },
      me: summary.me,
      partner: user,
      partnerStage: 4,
      partnerWeightChange: null,
      partnerDistance: null,
      lead,
      weightSeries: summary.weightSeries,
      distanceSeries: summary.distanceSeries,
      travelChallenge: summary.travelChallenge,
    };
    const output = toGetHomeSummaryFlowOutput(input);
    assert.equal(output.periodStartDate, "2026-12-28");
    assert.equal(output.periodEndDate, "2026-12-30");
    assert.equal(output.partner?.userId, "usr_me");
    assert.equal(output.partner?.distanceKm, 0);
    assert.equal("heightCm" in (output.partner ?? {}), false);
    assert.equal(toGetHomeSummaryFlowOutput({ ...input, partner: null }).partner, null);
    assert.equal(toGetHomeSummaryFlowOutput({ ...input, partnerStage: null }).partner, null);
  });

  it("エラーを定義どおりの HTTP レスポンスにする", () => {
    assert.deepEqual(toErrorResponse({ error: new ServiceError("PROFILE_NOT_FOUND") }), {
      statusCode: 404,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        code: "PROFILE_NOT_FOUND",
        message: "プロフィールがまだ登録されていません。",
      }),
    });
  });
});
