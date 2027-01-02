import {
  MAX_AREA_LENGTH,
  MAX_HEIGHT_CM,
  MAX_NAME_LENGTH,
  MIN_HEIGHT_CM,
  SET_COLOR_CODES,
  SET_GENDERS,
} from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { MeRepository } from "../../../repositories/meRepository";
import { assertAccountWritable } from "../../account/accountAccess";
import type { ColorCode, Gender, UserRecord } from "../../../repositories/models";
import { calculateBodyStage } from "../../home/logic/bodyStageLogic";
import { latestWeight } from "../../home/logic/periodDiffLogic";
import {
  calculateBmi,
  isProfileRegistered,
  isValidWeightStep,
  resolveDefaultColorCode,
  resolvePairStatus,
} from "../logic/meLogic";
import { toUpdateMeFlowOutput, type UpdateMeFlowInput, type UpdateMeFlowOutput } from "../models";

export async function runUpdateMeFlow(
  input: UpdateMeFlowInput,
  repository: MeRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
): Promise<UpdateMeFlowOutput> {
  // 1. 認証済みのユーザーIDとリクエスト本文を検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  if (!input.isValidBody) {
    throw new ServiceError("INVALID_REQUEST");
  }
  const userId = input.userId;
  await assertAccountWritable(userId, deletionRepository, new Date().toISOString());

  const profilePatch: Partial<UserRecord> = {};
  if (input.hasName && input.name !== undefined) {
    if (typeof input.name !== "string") throw new ServiceError("INVALID_REQUEST");
    const trimmedName = input.name.trim();
    const nameLength = Array.from(trimmedName).length;
    if (nameLength === 0 || nameLength > MAX_NAME_LENGTH) {
      throw new ServiceError("INVALID_REQUEST");
    }
    profilePatch.name = trimmedName;
  }

  if (input.hasGender && input.gender !== undefined) {
    if (typeof input.gender !== "string" || !SET_GENDERS.has(input.gender as Gender)) {
      throw new ServiceError("INVALID_REQUEST");
    }
    profilePatch.gender = input.gender as Gender;
  }

  if (input.hasHeightCm && input.heightCm !== undefined) {
    if (
      typeof input.heightCm !== "number"
      || !Number.isFinite(input.heightCm)
      || input.heightCm < MIN_HEIGHT_CM
      || input.heightCm > MAX_HEIGHT_CM
    ) {
      throw new ServiceError("INVALID_REQUEST");
    }
    profilePatch.heightCm = input.heightCm;
  }

  if (input.hasColorCode && input.colorCode !== undefined) {
    if (typeof input.colorCode !== "string" || !SET_COLOR_CODES.has(input.colorCode as ColorCode)) {
      throw new ServiceError("INVALID_REQUEST");
    }
    profilePatch.colorCode = input.colorCode as ColorCode;
  }

  if (input.hasArea && input.area !== undefined) {
    if (input.area === null) {
      profilePatch.area = null;
    } else {
      if (typeof input.area !== "string") throw new ServiceError("INVALID_REQUEST");
      const trimmedArea = input.area.trim();
      const areaLength = Array.from(trimmedArea).length;
      if (areaLength === 0 || areaLength > MAX_AREA_LENGTH) {
        throw new ServiceError("INVALID_REQUEST");
      }
      profilePatch.area = trimmedArea;
    }
  }

  if (input.hasTargetWeightKg && input.targetWeightKg !== undefined) {
    if (input.targetWeightKg === null) {
      profilePatch.targetWeightKg = null;
    } else if (typeof input.targetWeightKg === "number" && isValidWeightStep({ weightKg: input.targetWeightKg })) {
      profilePatch.targetWeightKg = input.targetWeightKg;
    } else {
      throw new ServiceError("INVALID_REQUEST");
    }
  }

  let initialWeightKg: number | null = null;
  if (input.hasCurrentWeightKg && input.currentWeightKg !== undefined) {
    if (typeof input.currentWeightKg !== "number" || !isValidWeightStep({ weightKg: input.currentWeightKg })) {
      throw new ServiceError("INVALID_REQUEST");
    }
    initialWeightKg = input.currentWeightKg;
  }

  // 2. 既存のプロフィール（初回登録なら空のレコード）に検証済みの項目を反映する
  const existingUser = await repository.findUser({ userId });
  const nextUser: UserRecord = {
    ...(existingUser ?? { userId, heightCm: null, targetWeightKg: null, pairId: null }),
    ...profilePatch,
  };
  if (!nextUser.colorCode && nextUser.gender) {
    nextUser.colorCode = resolveDefaultColorCode({ gender: nextUser.gender });
  }

  // 3. プロフィールと（指定があれば）当日の体重記録を保存する
  const savedUser = await repository.saveUser({ user: nextUser });
  if (initialWeightKg !== null) {
    await repository.saveWeightLog({
      userId,
      weightLog: {
        recordedDate: input.today,
        weightKg: initialWeightKg,
        updatedAt: input.now,
      },
    });
  }

  // 4. 更新後のプロフィール・BMI・体型ステージ・ペア状態を返す
  const [pair, listWeightLogs] = await Promise.all([
    repository.findPairByUser({ userId }),
    repository.listWeightLogs({ userId }),
  ]);
  const currentWeightKg = latestWeight({ listWeightLogs });
  const bmi = calculateBmi({ currentWeightKg, heightCm: savedUser.heightCm });
  const bodyStage = calculateBodyStage({
    currentWeightKg,
    heightCm: savedUser.heightCm,
    targetWeightKg: savedUser.targetWeightKg,
  });
  const pairStatus = resolvePairStatus({ user: savedUser, pair });
  const profileRegistered = isProfileRegistered({ user: savedUser });

  return toUpdateMeFlowOutput({
    user: savedUser,
    profileRegistered,
    currentWeightKg,
    bmi,
    bodyStage,
    pairStatus,
  });
}
