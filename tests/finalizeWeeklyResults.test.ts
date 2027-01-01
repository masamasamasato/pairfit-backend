import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { WeeklyResultController } from "../src/controllers/weeklyResultController";
import { InMemoryWeeklyResultRepository } from "../src/repositories/inMemoryWeeklyResultRepository";
import type { PairMembershipRecord, UserRecord, WalkSessionRecord, WalkingDistanceRecord } from "../src/repositories/models";
import { WeeklyResultService } from "../src/services/weeklyResult/weeklyResultService";
import { previousWeekRange } from "../src/services/weeklyResult/logic/weeklyResultLogic";
import { WEEKLY_RESULT_CUTOFF } from "../src/constants";

const me: UserRecord = { userId: "usr_me", heightCm: 172, targetWeightKg: 64, pairId: "pair_01" };
const partner: UserRecord = { userId: "usr_partner", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" };

function membership(overrides: Partial<PairMembershipRecord> = {}): PairMembershipRecord {
  return {
    userId: me.userId,
    partnerUserId: partner.userId,
    pairedAt: "2026-12-01T00:00:00+09:00",
    endedAt: null,
    endReason: null,
    ...overrides,
  };
}

function walk(startedAt: string, distanceM: number, receivedAt = startedAt): WalkSessionRecord {
  return { startedAt, distanceM, receivedAt };
}

function cutoffNow(minuteOffset: number): string {
  const base = Date.parse("2027-01-04T00:00:00+09:00");
  const offsetMs = (WEEKLY_RESULT_CUTOFF.HOUR * 60 + WEEKLY_RESULT_CUTOFF.MINUTE + minuteOffset) * 60 * 1000;
  return new Date(base + offsetMs).toISOString();
}

async function finalize(seed: ConstructorParameters<typeof InMemoryWeeklyResultRepository>[0], now: string) {
  const repository = new InMemoryWeeklyResultRepository(seed);
  const controller = new WeeklyResultController(new WeeklyResultService(repository));
  const output = await controller.finalizeWeeklyResults({ now });
  return { output, repository };
}

describe("週の勝敗確定", () => {
  const inputData1 = { now: cutoffNow(-1) };
  it("ケース1：締めの前のとき、勝敗を保存しないことを確認する", async () => {
    const { output, repository } = await finalize({ listUsers: [me, partner] }, inputData1.now);
    assert.equal(output.skipped, true);
    assert.equal(repository.listSavedResults.length, 0);
  });

  const inputData2 = { now: cutoffNow(0) };
  it("ケース2：先週ずっとペアで自分の距離が大きいとき、me を保存することを確認する", async () => {
    const { repository } = await finalize({
      listUsers: [me, partner],
      listMemberships: [
        membership(),
        membership({ userId: partner.userId, partnerUserId: me.userId }),
      ],
      mapWalkSessionsByUserId: {
        [me.userId]: [walk("2026-12-30T09:00:00+09:00", 4000)],
        [partner.userId]: [walk("2026-12-30T09:00:00+09:00", 2000)],
      },
    }, inputData2.now);
    const saved = repository.listSavedResults.find((item) => item.userId === me.userId);
    assert.equal(saved?.weeklyResult, "me");
    assert.equal(saved?.weekStart, "2026-12-28");
  });

  const inputData3 = { now: cutoffNow(0) };
  it("ケース3：先週の距離が同じとき、tie を保存することを確認する", async () => {
    const { repository } = await finalize({
      listUsers: [me, partner],
      listMemberships: [membership(), membership({ userId: partner.userId, partnerUserId: me.userId })],
      mapWalkSessionsByUserId: {
        [me.userId]: [walk("2026-12-30T09:00:00+09:00", 3000)],
        [partner.userId]: [walk("2026-12-30T09:00:00+09:00", 3000)],
      },
    }, inputData3.now);
    assert.equal(repository.listSavedResults.find((item) => item.userId === me.userId)?.weeklyResult, "tie");
  });

  const inputData4 = { now: cutoffNow(0) };
  it("ケース4：週の途中でペアになったとき、none を保存することを確認する", async () => {
    const { repository } = await finalize({
      listUsers: [me, partner],
      listMemberships: [membership({ pairedAt: "2026-12-30T09:00:00+09:00" })],
    }, inputData4.now);
    assert.equal(repository.listSavedResults.find((item) => item.userId === me.userId)?.weeklyResult, "none");
  });

  const inputData5 = { now: cutoffNow(0) };
  it("ケース5：週の途中で解除したとき、none を保存することを確認する", async () => {
    const { repository } = await finalize({
      listUsers: [me, partner],
      listMemberships: [membership({ endedAt: "2026-12-31T09:00:00+09:00", endReason: "unpaired" })],
    }, inputData5.now);
    assert.equal(repository.listSavedResults.find((item) => item.userId === me.userId)?.weeklyResult, "none");
  });

  const inputData6 = { now: cutoffNow(0) };
  it("ケース6：週の途中で相手がアカウント削除したとき、none を保存することを確認する", async () => {
    const { repository } = await finalize({
      listUsers: [me],
      listMemberships: [membership({ endedAt: "2026-12-31T09:00:00+09:00", endReason: "partner_deleted" })],
    }, inputData6.now);
    assert.equal(repository.listSavedResults.find((item) => item.userId === me.userId)?.weeklyResult, "none");
  });

  const inputData7 = { now: cutoffNow(0) };
  it("ケース7：締めのあと届いた前週の散歩は距離に入れないことを確認する", async () => {
    const { repository } = await finalize({
      listUsers: [me, partner],
      listMemberships: [membership(), membership({ userId: partner.userId, partnerUserId: me.userId })],
      mapWalkSessionsByUserId: {
        [me.userId]: [
          walk("2026-12-30T09:00:00+09:00", 1000),
          walk("2026-12-31T09:00:00+09:00", 9000, cutoffNow(1)),
        ],
        [partner.userId]: [walk("2026-12-30T09:00:00+09:00", 2000)],
      },
    }, inputData7.now);
    assert.equal(repository.listSavedResults.find((item) => item.userId === me.userId)?.weeklyResult, "partner");
  });

  const inputData8 = { now: cutoffNow(0) };
  it("ケース8：同じ日は散歩と歩行距離の大きい方だけを使うことを確認する", async () => {
    const walking: WalkingDistanceRecord = {
      recordedDate: "2026-12-30",
      distanceKm: 5,
      receivedAt: "2026-12-30T21:00:00+09:00",
    };
    const { repository } = await finalize({
      listUsers: [me, partner],
      listMemberships: [membership(), membership({ userId: partner.userId, partnerUserId: me.userId })],
      mapWalkSessionsByUserId: {
        [me.userId]: [walk("2026-12-30T09:00:00+09:00", 2000)],
        [partner.userId]: [walk("2026-12-30T09:00:00+09:00", 4000)],
      },
      mapWalkingDistancesByUserId: { [me.userId]: [walking] },
    }, inputData8.now);
    const saved = repository.listSavedResults.find((item) => item.userId === me.userId);
    assert.equal(saved?.myDistanceKm, 5);
    assert.equal(saved?.weeklyResult, "me");
  });

  it("ケース9：締めの判定が WEEKLY_RESULT_CUTOFF だけを見ることを確認する", () => {
    const inputData9 = previousWeekRange({ now: new Date(cutoffNow(0)) });
    assert.equal(WEEKLY_RESULT_CUTOFF.TIME_ZONE, "Asia/Tokyo");
    assert.equal(WEEKLY_RESULT_CUTOFF.WEEKDAY, "MON");
    assert.equal(inputData9.weekStart, "2026-12-28");
    assert.equal(Date.parse(inputData9.cutoffAt), Date.parse(cutoffNow(0)));
  });
});
