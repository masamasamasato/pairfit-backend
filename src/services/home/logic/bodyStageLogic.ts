import type { CalculateBodyStageInput, CalculateBodyStageOutput } from "./models";

// 設計資料に計算式がないため、BMI を暫定的に 10 段階に分ける。
// index + 1 がステージ。BMI 18.5 未満が 1、35 以上が 10
const LIST_BMI_LOWER_BOUNDS = [0, 18.5, 20, 21.5, 23, 25, 27.5, 30, 32.5, 35];

/** 体型ステージ（1〜10）。体重が未記録なら目標体重を使い、計算できなければ 5 を返す */
export function calculateBodyStage({ currentWeightKg, heightCm, targetWeightKg }: CalculateBodyStageInput): CalculateBodyStageOutput {
  const weight = currentWeightKg ?? targetWeightKg;
  if (weight == null || heightCm == null || heightCm <= 0 || weight <= 0) {
    return 5;
  }
  const bmi = weight / (heightCm / 100) ** 2;
  return Math.max(1, LIST_BMI_LOWER_BOUNDS.filter((bound) => bmi >= bound).length);
}
