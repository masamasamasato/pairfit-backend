import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  HomeRepository,
  TravelChallengeRecord,
  UserRecord,
  WalkSessionRecord,
  WeightLogRecord,
} from "../src/repositories/homeRepository";
import {
  getHomeSummaryFlow,
  UserNotFoundError,
} from "../src/services/home/flow/getHomeSummaryFlow";

const TODAY = "2026-12-30"; // 水曜日。週の開始は 2026-12-28

const me: UserRecord = {
  userId: "usr_me",
  name: "あなた",
  gender: "male",
  colorCode: "#3A668C",
  heightCm: 172,
  targetWeightKg: 64,
  pairId: "pair_01",
};
const partner: UserRecord = {
  userId: "usr_partner",
  name: "パートナー",
  gender: "female",
  colorCode: "#C25934",
  heightCm: 158,
  targetWeightKg: 50,
  pairId: "pair_01",
};

class MockHomeRepository implements HomeRepository {
  calls: string[] = [];
  constructor(private readonly paired = true, private readonly userExists = true) {}

  async findUser(userId: string) {
    this.calls.push(`findUser:${userId}`);
    return this.userExists ? me : null;
  }
  async findPartner() {
    this.calls.push("findPartner");
    return this.paired ? partner : null;
  }
  async listWeightLogs(userId: string): Promise<WeightLogRecord[]> {
    this.calls.push(`listWeightLogs:${userId}`);
    if (userId === partner.userId) {
      return [
        { recordedDate: "2026-12-27", weightKg: 52.0 },
        { recordedDate: "2026-12-30", weightKg: 51.6 },
      ];
    }
    return [
      { recordedDate: "2026-12-27", weightKg: 68.0 },
      { recordedDate: "2026-12-29", weightKg: 67.6 },
      { recordedDate: "2026-12-30", weightKg: 67.4 },
    ];
  }
  async listWalkSessions(userId: string): Promise<WalkSessionRecord[]> {
    this.calls.push(`listWalkSessions:${userId}`);
    if (userId === partner.userId) {
      return [{ startedAt: "2026-12-29T09:00:00+09:00", distanceM: 9800 }];
    }
    return [
      { startedAt: "2026-12-28T09:00:00+09:00", distanceM: 6000 },
      { startedAt: "2026-12-30T09:00:00+09:00", distanceM: 6400 },
    ];
  }
  async findDisplayedTravelChallenge(): Promise<TravelChallengeRecord | null> {
    this.calls.push("findDisplayedTravelChallenge");
    return {
      courseId: "kanto",
      courseName: "関東一周",
      displayed: true,
      totalDistanceKm: 520,
      checkpoints: [{ name: "横浜", distanceKm: 60 }],
    };
  }
}

function collectKeys(value: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const v of value) collectKeys(v, keys);
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      keys.add(k);
      collectKeys(v, keys);
    }
  }
  return keys;
}

describe("getHomeSummaryFlow", () => {
  it("ふたりの体型ステージ・差分・リード・系列・旅チャレンジを組み立てる", async () => {
    const repo = new MockHomeRepository();
    const result = await getHomeSummaryFlow(repo, "usr_me", "week", TODAY);

    assert.equal(result.period, "week");
    assert.equal(result.period_start_date, "2026-12-28");
    assert.equal(result.period_end_date, TODAY);

    assert.equal(result.me.user_id, "usr_me");
    assert.equal(result.me.weight_change_kg, -0.6);
    assert.equal(result.me.distance_km, 12.4);
    assert.ok(result.me.body_stage >= 1 && result.me.body_stage <= 10);

    assert.ok(result.partner);
    assert.equal(result.partner?.weight_change_kg, -0.4);
    assert.equal(result.partner?.distance_km, 9.8);

    assert.deepEqual(result.lead.weight, { leader: "me", diff_kg: 0.2 });
    assert.deepEqual(result.lead.distance, { leader: "me", diff_km: 2.6 });

    assert.equal(result.weight_series.length, 3);
    assert.equal(result.distance_series.length, 3);
    assert.equal(result.travel_challenge?.course_id, "kanto");

    // Repository を順に呼んでいる
    assert.deepEqual(repo.calls.slice(0, 2), ["findUser:usr_me", "findPartner"]);
    assert.ok(repo.calls.includes("findDisplayedTravelChallenge"));
  });

  it("レスポンスに生体重・BMI を含めない", async () => {
    const result = await getHomeSummaryFlow(new MockHomeRepository(), "usr_me", "month", TODAY);
    const keys = collectKeys(result);
    for (const forbidden of ["weight_kg", "bmi", "current_weight_kg", "target_weight_kg", "height_cm"]) {
      assert.ok(!keys.has(forbidden), `${forbidden} が含まれています`);
    }
  });

  it("未連携なら partner は null で、パートナーのデータは取得しない", async () => {
    const repo = new MockHomeRepository(false);
    const result = await getHomeSummaryFlow(repo, "usr_me", "week", TODAY);
    assert.equal(result.partner, null);
    assert.equal(result.lead.weight, undefined);
    assert.ok(!repo.calls.includes("listWeightLogs:usr_partner"));
    assert.ok(result.weight_series.every((p) => p.partner_change_kg === null));
  });

  it("ユーザーがなければ UserNotFoundError", async () => {
    await assert.rejects(
      getHomeSummaryFlow(new MockHomeRepository(true, false), "usr_none", "week", TODAY),
      UserNotFoundError,
    );
  });
});
