import {
  BMI_HEIGHT_EXPONENT,
  CM_PER_METER,
  MAP_DEFAULT_COLOR_BY_GENDER,
  MAP_PAIR_STATUS_BY_NAME,
  MAX_WEIGHT_KG,
  MIN_WEIGHT_KG,
  WEIGHT_STEP_FACTOR,
  WEIGHT_STEP_TOLERANCE,
} from "../../../constants";
import { round1 } from "../../home/logic/periodDiffLogic";
import type {
  CalculateBmiInput,
  CalculateBmiOutput,
  IsProfileRegisteredInput,
  IsProfileRegisteredOutput,
  IsValidWeightStepInput,
  IsValidWeightStepOutput,
  ResolveDefaultColorCodeInput,
  ResolveDefaultColorCodeOutput,
  ResolvePairStatusInput,
  ResolvePairStatusOutput,
} from "./models";

/** 体重と身長から BMI（小数第1位）を計算する。計算できなければ null */
export function calculateBmi({ currentWeightKg, heightCm }: CalculateBmiInput): CalculateBmiOutput {
  if (currentWeightKg == null || heightCm == null || currentWeightKg <= 0 || heightCm <= 0) {
    return null;
  }
  const heightMeters = heightCm / CM_PER_METER;
  return round1(currentWeightKg / heightMeters ** BMI_HEIGHT_EXPONENT);
}

/** 初回登録（名前・性別・身長）が完了しているかを判定する */
export function isProfileRegistered({ user }: IsProfileRegisteredInput): IsProfileRegisteredOutput {
  return Boolean(user.name && user.gender && user.heightCm != null);
}

/** ペア情報からペア状態を判定する */
export function resolvePairStatus({ user, pair }: ResolvePairStatusInput): ResolvePairStatusOutput {
  if (!pair) return MAP_PAIR_STATUS_BY_NAME.NONE;
  if (pair.userBId != null) return MAP_PAIR_STATUS_BY_NAME.PAIRED;
  if (pair.userAId === user.userId) return MAP_PAIR_STATUS_BY_NAME.INVITED;
  return MAP_PAIR_STATUS_BY_NAME.NONE;
}

/** 性別に応じたイメージカラー初期値を返す */
export function resolveDefaultColorCode({ gender }: ResolveDefaultColorCodeInput): ResolveDefaultColorCodeOutput {
  if (!gender) return undefined;
  return MAP_DEFAULT_COLOR_BY_GENDER[gender];
}

/** 体重が 20〜300kg の 0.1kg 単位であるかを判定する */
export function isValidWeightStep({ weightKg }: IsValidWeightStepInput): IsValidWeightStepOutput {
  if (!Number.isFinite(weightKg)) return false;
  if (weightKg < MIN_WEIGHT_KG || weightKg > MAX_WEIGHT_KG) return false;
  const scaled = weightKg * WEIGHT_STEP_FACTOR;
  return Math.abs(scaled - Math.round(scaled)) < WEIGHT_STEP_TOLERANCE;
}
