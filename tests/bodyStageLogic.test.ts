import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateBodyStage } from "../src/services/home/logic/bodyStageLogic";

describe("bodyStageLogic", () => {
  it("BMI の境界値でステージが 1〜10 の間で切り替わる", () => {
    // 身長 100cm なら体重と BMI が同じ数値になる
    const cases = [
      [5, 1], [18.49, 1], [18.5, 2], [19.99, 2], [20, 3],
      [25, 6], [34.99, 9], [35, 10], [80, 10],
    ] as const;
    for (const [weight, expected] of cases) {
      assert.equal(
        calculateBodyStage({ currentWeightKg: weight, heightCm: 100, targetWeightKg: null }),
        expected,
      );
    }
  });

  it("体重と身長からステージを返す", () => {
    // 68kg / 1.72m^2 ≒ 22.99 → ステージ 4
    assert.equal(calculateBodyStage({ currentWeightKg: 68, heightCm: 172, targetWeightKg: 64 }), 4);
  });

  it("現在の体重がなければ目標体重を使い、どちらもなければ 5 を返す", () => {
    // 64kg / 1.72m^2 ≒ 21.63 → ステージ 4
    assert.equal(calculateBodyStage({ currentWeightKg: null, heightCm: 172, targetWeightKg: 64 }), 4);
    assert.equal(calculateBodyStage({ currentWeightKg: null, heightCm: 172, targetWeightKg: null }), 5);
  });
});
