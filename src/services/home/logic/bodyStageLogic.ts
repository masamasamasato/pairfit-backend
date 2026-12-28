// 体型ステージ（1〜10）の算出。副作用のない純粋関数だけを置く。
// 設計資料に計算式の記載がないため、BMI を 10 段階に分ける暫定ルールとする。
// 戻り値はステージだけで、生体重・BMI は返さない。

import type {
  BodyStageFromBmiInput,
  BodyStageFromBmiOutput,
  CalculateBmiInput,
  CalculateBmiOutput,
  CalculateBodyStageInput,
  CalculateBodyStageOutput,
} from "./models";

const MIN_STAGE = 1;
const MAX_STAGE = 10;

/** BMI の下限値。index + 1 がステージ。BMI 18.5 未満が 1、35 以上が 10 */
const BMI_LOWER_BOUNDS = [0, 18.5, 20, 21.5, 23, 25, 27.5, 30, 32.5, 35];

export function calculateBmi(input: CalculateBmiInput): CalculateBmiOutput {
  const { weightKg, heightCm } = input;
  const heightM = heightCm / 100;
  return weightKg / (heightM * heightM);
}

export function bodyStageFromBmi(input: BodyStageFromBmiInput): BodyStageFromBmiOutput {
  const { bmi } = input;
  let stage = MIN_STAGE;
  for (let i = 0; i < BMI_LOWER_BOUNDS.length; i++) {
    if (bmi >= (BMI_LOWER_BOUNDS[i] ?? 0)) stage = i + 1;
  }
  return Math.min(MAX_STAGE, Math.max(MIN_STAGE, stage));
}

/**
 * 現在の体重と身長から体型ステージを返す。
 * 目標体重は、現在の体重が未記録のときに代わりの体重として使う。
 * 体重も身長も足りなければ、中央のステージ 5 を返す。
 */
export function calculateBodyStage(input: CalculateBodyStageInput): CalculateBodyStageOutput {
  const weight = input.currentWeightKg ?? input.targetWeightKg;
  if (weight == null || input.heightCm == null || input.heightCm <= 0 || weight <= 0) {
    return 5;
  }
  return bodyStageFromBmi({ bmi: calculateBmi({ weightKg: weight, heightCm: input.heightCm }) });
}
