import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { HomeRepository } from "../src/repositories/homeRepository";
import type {
  FindUserInput,
  ListWalkSessionsInput,
  ListWeightLogsInput,
  TravelChallengeRecord,
  UserRecord,
  WalkSessionRecord,
  WeightLogRecord,
} from "../src/repositories/models";
import { ServiceError } from "../src/errors/errorDefinitions";
import { getHomeSummaryFlow } from "../src/services/home/flow/getHomeSummaryFlow";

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

  async findUser(input: FindUserInput) {
    this.calls.push(`findUser:${input.userId}`);
    return this.userExists ? me : null;
  }
  async findPartner() {
    this.calls.push("findPartner");
    return this.paired ? partner : null;
  }
  async listWeightLogs(input: ListWeightLogsInput): Promise<WeightLogRecord[]> {
    const { userId } = input;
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
  async listWalkSessions(input: ListWalkSessionsInput): Promise<WalkSessionRecord[]> {
    const { userId } = input;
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
    const result = await getHomeSummaryFlow(repo, { userId: "usr_me", period: "week", today: TODAY });

    assert.equal(result.period, "week");
    assert.equal(result.periodStartDate, "2026-12-28");
    assert.equal(result.periodEndDate, TODAY);

    assert.equal(result.me.userId, "usr_me");
    assert.equal(result.me.weightChangeKg, -0.6);
    assert.equal(result.me.distanceKm, 12.4);
    assert.ok(result.me.bodyStage >= 1 && result.me.bodyStage <= 10);

    assert.ok(result.partner);
    assert.equal(result.partner?.weightChangeKg, -0.4);
    assert.equal(result.partner?.distanceKm, 9.8);

    assert.deepEqual(result.lead.weight, { leader: "me", diffKg: 0.2 });
    assert.deepEqual(result.lead.distance, { leader: "me", diffKm: 2.6 });

    assert.equal(result.weightSeries.length, 3);
    assert.equal(result.distanceSeries.length, 3);
    assert.equal(result.travelChallenge?.courseId, "kanto");

    // Repository を順に呼んでいる
    assert.deepEqual(repo.calls.slice(0, 2), ["findUser:usr_me", "findPartner"]);
    assert.ok(repo.calls.includes("findDisplayedTravelChallenge"));
  });

  it("レスポンスに生体重・BMI を含めない", async () => {
    const result = await getHomeSummaryFlow(new MockHomeRepository(), { userId: "usr_me", period: "month", today: TODAY });
    const keys = collectKeys(result);
    for (const forbidden of ["weight_kg", "bmi", "current_weight_kg", "target_weight_kg", "height_cm", "weightKg", "currentWeightKg", "targetWeightKg", "latestWeightKg", "heightCm"]) {
      assert.ok(!keys.has(forbidden), `${forbidden} が含まれています`);
    }
  });

  it("未連携なら partner は null で、パートナーのデータは取得しない", async () => {
    const repo = new MockHomeRepository(false);
    const result = await getHomeSummaryFlow(repo, { userId: "usr_me", period: "week", today: TODAY });
    assert.equal(result.partner, null);
    assert.equal(result.lead.weight, undefined);
    assert.ok(!repo.calls.includes("listWeightLogs:usr_partner"));
    assert.ok(result.weightSeries.every((p) => p.partnerChangeKg === null));
  });

  it("ユーザーがなければ PROFILE_NOT_FOUND", async () => {
    await assert.rejects(
      getHomeSummaryFlow(new MockHomeRepository(true, false), { userId: "usr_none", period: "week", today: TODAY }),
      (error: unknown) => {
        assert.ok(error instanceof ServiceError);
        assert.equal(error.code, "PROFILE_NOT_FOUND");
        return true;
      },
    );
  });
});
