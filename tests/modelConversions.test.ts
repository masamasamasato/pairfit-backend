import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { GetHomeSummaryControllerInput } from "../src/controllers/models";
import {
  toGetHomeSummaryControllerOutput,
  toGetHomeSummaryServiceInput,
} from "../src/controllers/models";
import { InMemoryHomeRepository } from "../src/repositories/inMemoryHomeRepository";
import type { UserRecord } from "../src/repositories/models";
import { HomeSummaryService } from "../src/services/home/homeSummaryService";
import { toGetHomeSummaryFlowOutput, toHomeMember } from "../src/services/home/models";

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
    } as unknown as GetHomeSummaryControllerInput;
    assert.deepEqual(toGetHomeSummaryServiceInput(event), { userId: "usr_me", period: "year" });
    assert.deepEqual(
      toGetHomeSummaryServiceInput({} as GetHomeSummaryControllerInput),
      { userId: undefined, period: undefined },
    );
  });

  it("最終レスポンスに生体重・BMI を含めず、パートナーがいなければ null にする", async () => {
    const summary = await service.getHomeSummary({ userId: "usr_me", period: "week" });
    const withPrivate = { ...user, weightKg: 68, bmi: 23 };
    const member = toHomeMember({
      user: withPrivate,
      bodyStage: 5,
      weightChangeKg: -1,
      distanceKm: 2,
    });
    const expected = {
      userId: "usr_me",
      bodyStage: 5,
      weightChangeKg: -1,
      distanceKm: 2,
      name: "あなた",
      gender: "male",
      colorCode: "#3A668C",
    };
    assert.deepEqual(member, expected);

    const output = toGetHomeSummaryFlowOutput({
      period: summary.period,
      range: { startDate: "2026-12-28", endDate: "2026-12-30" },
      me: member,
      partner: null,
      weight: { leader: "me", diffKg: 1 },
      distance: null,
      weightSeries: summary.weightSeries,
      distanceSeries: summary.distanceSeries,
      travelChallenge: null,
    });
    assert.deepEqual(output, {
      period: "week",
      periodStartDate: "2026-12-28",
      periodEndDate: "2026-12-30",
      me: expected,
      partner: null,
      lead: { weight: { leader: "me", diffKg: 1 } },
      weightSeries: summary.weightSeries,
      distanceSeries: summary.distanceSeries,
      travelChallenge: null,
    });

    // 中間データに非公開の項目が混ざっても、HTTP レスポンスには含めない
    const mixed = { ...member, weightKg: 68, bmi: 23 } as unknown as typeof member;
    const body = JSON.parse(toGetHomeSummaryControllerOutput({ ...output, me: mixed }).body);
    assert.equal(body.partner, null);
    assert.equal(body.travel_challenge, null);
    assert.deepEqual(body.me, {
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
});
