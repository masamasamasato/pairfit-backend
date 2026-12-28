import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bodyStageFromBmi,
  calculateBodyStage,
} from "../src/services/home/logic/bodyStageLogic";

describe("bodyStageLogic", () => {
  it("BMI の境界値でステージが切り替わる", () => {
    assert.equal(bodyStageFromBmi({ bmi: 18.49 }), 1);
    assert.equal(bodyStageFromBmi({ bmi: 18.5 }), 2);
    assert.equal(bodyStageFromBmi({ bmi: 19.99 }), 2);
    assert.equal(bodyStageFromBmi({ bmi: 20 }), 3);
    assert.equal(bodyStageFromBmi({ bmi: 25 }), 6);
    assert.equal(bodyStageFromBmi({ bmi: 34.99 }), 9);
    assert.equal(bodyStageFromBmi({ bmi: 35 }), 10);
    assert.equal(bodyStageFromBmi({ bmi: 60 }), 10);
  });

  it("ステージは 1〜10 に収まる", () => {
    for (const bmi of [5, 18.5, 22, 30, 80]) {
      const stage = bodyStageFromBmi({ bmi });
      assert.ok(stage >= 1 && stage <= 10);
      assert.ok(Number.isInteger(stage));
    }
  });

  it("体重と身長からステージを返し、生体重・BMI は返さない", () => {
    const stage = calculateBodyStage({ currentWeightKg: 68, heightCm: 172, targetWeightKg: 64 });
    assert.equal(typeof stage, "number");
    // 68kg / 1.72m^2 ≒ 22.99 → ステージ 4
    assert.equal(stage, 4);
  });

  it("現在の体重がなければ目標体重を使い、どちらもなければ 5 を返す", () => {
    assert.equal(
      calculateBodyStage({ currentWeightKg: null, heightCm: 172, targetWeightKg: 64 }),
      bodyStageFromBmi({ bmi: 64 / 1.72 ** 2 }),
    );
    assert.equal(
      calculateBodyStage({ currentWeightKg: null, heightCm: 172, targetWeightKg: null }),
      5,
    );
  });
});
