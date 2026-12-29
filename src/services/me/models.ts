import type { ColorCode, Gender, PairStatus, UserRecord } from "../../repositories/models";

export interface GetMeInput {
  userId: unknown;
}

export interface GetMeOutput {
  userId: string;
  profileRegistered: boolean;
  name?: string;
  gender?: Gender;
  heightCm?: number;
  colorCode?: ColorCode;
  area?: string | null;
  targetWeightKg: number | null;
  currentWeightKg: number | null;
  bmi: number | null;
  bodyStage: number;
  pairStatus: PairStatus;
  pairId: string | null;
}

export type GetMeFlowInput = GetMeInput;
export type GetMeFlowOutput = GetMeOutput;

export interface UpdateMeInput {
  userId: unknown;
  isValidBody: boolean;
  hasName?: boolean;
  name?: unknown;
  hasGender?: boolean;
  gender?: unknown;
  hasHeightCm?: boolean;
  heightCm?: unknown;
  hasColorCode?: boolean;
  colorCode?: unknown;
  hasArea?: boolean;
  area?: unknown;
  hasCurrentWeightKg?: boolean;
  currentWeightKg?: unknown;
  hasTargetWeightKg?: boolean;
  targetWeightKg?: unknown;
}
export type UpdateMeOutput = GetMeOutput;

export interface UpdateMeFlowInput extends UpdateMeInput {
  today: string;
  now: string;
}
export type UpdateMeFlowOutput = UpdateMeOutput;

export interface ResetMyDataInput {
  userId: unknown;
}

export interface ResetMyDataOutput {
  reset: boolean;
  deletedWeightLogs: number;
  deletedWalkSessions: number;
  travelChallengesReset: boolean;
  resetAt: string;
}

export interface ResetMyDataFlowInput extends ResetMyDataInput {
  now: string;
}
export type ResetMyDataFlowOutput = ResetMyDataOutput;

export interface ToGetMeFlowOutputInput {
  user: UserRecord;
  profileRegistered: boolean;
  currentWeightKg: number | null;
  bmi: number | null;
  bodyStage: number;
  pairStatus: PairStatus;
}

export function toGetMeFlowOutput({
  user,
  profileRegistered,
  currentWeightKg,
  bmi,
  bodyStage,
  pairStatus,
}: ToGetMeFlowOutputInput): GetMeFlowOutput {
  const output: GetMeFlowOutput = {
    userId: user.userId,
    profileRegistered,
    targetWeightKg: user.targetWeightKg,
    currentWeightKg,
    bmi,
    bodyStage,
    pairStatus,
    pairId: user.pairId,
  };
  if (user.name !== undefined) output.name = user.name;
  if (user.gender !== undefined) output.gender = user.gender;
  if (user.heightCm !== null) output.heightCm = user.heightCm;
  if (user.colorCode !== undefined) output.colorCode = user.colorCode;
  if (user.area !== undefined) output.area = user.area;
  return output;
}

export const toUpdateMeFlowOutput = toGetMeFlowOutput;

export interface ToResetMyDataFlowOutputInput {
  deletedWeightLogs: number;
  deletedWalkSessions: number;
  travelChallengesReset: boolean;
  resetAt: string;
}

export function toResetMyDataFlowOutput({
  deletedWeightLogs,
  deletedWalkSessions,
  travelChallengesReset,
  resetAt,
}: ToResetMyDataFlowOutputInput): ResetMyDataFlowOutput {
  return {
    reset: true,
    deletedWeightLogs,
    deletedWalkSessions,
    travelChallengesReset,
    resetAt,
  };
}
