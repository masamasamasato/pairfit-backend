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
      totalWalkDistanceKm([
        { startedAt: "2026-12-01T09:00:00+09:00", distanceM: 1800 },
        { startedAt: "2026-12-02T09:00:00+09:00", distanceM: 2400 },
      ]),
      4.2,
    );
  });

  it("進捗率は 0〜1 に収まる", () => {
    assert.equal(progressRate(260, 520), 0.5);
    assert.equal(progressRate(600, 520), 1);
    assert.equal(progressRate(10, 0), 0);
  });

  it("次のチェックポイントは自分の累計距離を基準にする", () => {
    assert.deepEqual(nextCheckpoint(checkpoints, 18.4), { name: "横浜", remaining_km: 41.6 });
    assert.deepEqual(nextCheckpoint(checkpoints, 60), { name: "千葉", remaining_km: 80 });
    assert.equal(nextCheckpoint(checkpoints, 200), null);
  });

  it("表示中でないコースはホームに出さない", () => {
    const result = buildHomeTravelChallenge(
      {
        courseId: "kanto",
        courseName: "関東一周",
        displayed: false,
        totalDistanceKm: 520,
        checkpoints,
      },
      [],
      null,
    );
    assert.equal(result, null);
  });
});
