import type { ColorCode, Gender, PairRecord, PairStatus, UserRecord } from "../../../repositories/models";

export interface CalculateBmiInput {
  currentWeightKg: number | null;
  heightCm: number | null;
}
export type CalculateBmiOutput = number | null;

export interface IsProfileRegisteredInput {
  user: UserRecord;
}
export type IsProfileRegisteredOutput = boolean;

export interface ResolvePairStatusInput {
  user: UserRecord;
  pair: PairRecord | null;
}
export type ResolvePairStatusOutput = PairStatus;

export interface ResolveDefaultColorCodeInput {
  gender?: Gender;
}
export type ResolveDefaultColorCodeOutput = ColorCode | undefined;

export interface IsValidWeightStepInput {
  weightKg: number;
}
export type IsValidWeightStepOutput = boolean;
