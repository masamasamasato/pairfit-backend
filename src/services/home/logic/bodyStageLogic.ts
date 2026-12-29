import type { CalculateBodyStageInput, CalculateBodyStageOutput } from "./models";
import {
  BMI_HEIGHT_EXPONENT,
  CM_PER_METER,
  DEFAULT_BODY_STAGE,
  LIST_BMI_LOWER_BOUNDS,
  MIN_BODY_STAGE,
} from "../../../constants";

// 設計資料に計算式がないため、BMI を暫定的に 10 段階に分ける。
// index + 1 がステージ。BMI 18.5 未満が 1、35 以上が 10

/** 体型ステージ（1〜10）。体重が未記録なら目標体重を使い、計算できなければ 5 を返す */
export function calculateBodyStage({ currentWeightKg, heightCm, targetWeightKg }: CalculateBodyStageInput): CalculateBodyStageOutput {
  const weight = currentWeightKg ?? targetWeightKg;
  if (weight == null || heightCm == null || heightCm <= 0 || weight <= 0) {
    return DEFAULT_BODY_STAGE;
  }
  const bmi = weight / (heightCm / CM_PER_METER) ** BMI_HEIGHT_EXPONENT;
  return Math.max(MIN_BODY_STAGE, LIST_BMI_LOWER_BOUNDS.filter((bound) => bmi >= bound).length);
}
