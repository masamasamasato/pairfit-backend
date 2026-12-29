import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildHomeTravelChallenge } from "../src/services/home/logic/travelProgressLogic";
import type { TravelChallengeRecord } from "../src/repositories/models";

const challenge: TravelChallengeRecord = {
  courseId: "kanto",
  courseName: "関東一周",
  displayed: true,
  totalDistanceKm: 520,
  // 順序が逆でも、距離が近いチェックポイントを選ぶ
  checkpoints: [
    { name: "千葉", distanceKm: 140 },
    { name: "横浜", distanceKm: 60 },
  ],
};
const walks = (...distances: number[]) =>
  distances.map((distanceM) => ({ startedAt: "2026-12-01T09:00:00+09:00", distanceM }));

describe("travelProgressLogic", () => {
  it("実測の散歩距離の累計から、次のチェックポイントと残り距離を求める", () => {
    const result = buildHomeTravelChallenge({ challenge, meWalks: walks(1800, 2400), partnerWalks: null });
    assert.equal(result?.meTotalDistanceKm, 4.2);
    assert.equal(result?.partnerTotalDistanceKm, null);
    assert.equal(result?.distanceDiffKm, null);
    assert.deepEqual(result?.nextCheckpoint, { name: "横浜", remainingKm: 55.8 });

    const atYokohama = buildHomeTravelChallenge({ challenge, meWalks: walks(60000), partnerWalks: walks(50000) });
    assert.deepEqual(atYokohama?.nextCheckpoint, { name: "千葉", remainingKm: 80 });
    assert.equal(atYokohama?.distanceDiffKm, 10);

    const finished = buildHomeTravelChallenge({ challenge, meWalks: walks(200000), partnerWalks: null });
    assert.equal(finished?.nextCheckpoint, null);
  });

  it("表示中でないコースはホームに出さない", () => {
    assert.equal(
      buildHomeTravelChallenge({ challenge: { ...challenge, displayed: false }, meWalks: [], partnerWalks: null }),
      null,
    );
  });
});
