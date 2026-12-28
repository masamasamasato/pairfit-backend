import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildHomeTravelChallenge,
  nextCheckpoint,
  progressRate,
  totalWalkDistanceKm,
} from "../src/services/home/logic/travelProgressLogic";

const checkpoints = [
  { name: "横浜", distanceKm: 60 },
  { name: "千葉", distanceKm: 140 },
];

describe("travelProgressLogic", () => {
  it("累計距離は実測の散歩距離の合計", () => {
    assert.equal(
      totalWalkDistanceKm({ walks: [
        { startedAt: "2026-12-01T09:00:00+09:00", distanceM: 1800 },
        { startedAt: "2026-12-02T09:00:00+09:00", distanceM: 2400 },
      ] }),
      4.2,
    );
  });

  it("進捗率は 0〜1 に収まる", () => {
    assert.equal(progressRate({ totalKm: 260, courseKm: 520 }), 0.5);
    assert.equal(progressRate({ totalKm: 600, courseKm: 520 }), 1);
    assert.equal(progressRate({ totalKm: 10, courseKm: 0 }), 0);
  });

  it("次のチェックポイントは自分の累計距離を基準にする", () => {
    assert.deepEqual(nextCheckpoint({ checkpoints, myTotalKm: 18.4 }), { name: "横浜", remainingKm: 41.6 });
    assert.deepEqual(nextCheckpoint({ checkpoints, myTotalKm: 60 }), { name: "千葉", remainingKm: 80 });
    assert.equal(nextCheckpoint({ checkpoints, myTotalKm: 200 }), null);
  });

  it("表示中でないコースはホームに出さない", () => {
    const result = buildHomeTravelChallenge({ challenge: {
        courseId: "kanto",
        courseName: "関東一周",
        displayed: false,
        totalDistanceKm: 520,
        checkpoints,
      }, meWalks: [], partnerWalks: null });
    assert.equal(result, null);
  });
});
