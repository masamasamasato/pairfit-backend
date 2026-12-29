import {
  MAX_AREA_LENGTH,
  MAX_HEIGHT_CM,
  MAX_NAME_LENGTH,
  MIN_HEIGHT_CM,
  SET_COLOR_CODES,
  SET_GENDERS,
} from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { MeRepository } from "../../../repositories/meRepository";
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
): Promise<UpdateMeFlowOutput> {
  // 1. 認証済みのユーザーIDとリクエスト本文を検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  if (!input.isValidBody) {
    throw new ServiceError("INVALID_REQUEST");
  }
  const userId = input.userId;

  // 2. 既存のプロフィールを取得する（初回登録なら空のレコードを作る）
  const existingUser = await repository.findUser({ userId });
  const nextUser: UserRecord = existingUser
    ? { ...existingUser }
    : { userId, heightCm: null, targetWeightKg: null, pairId: null };

  // 3. 送られた項目だけを検証して反映する
  if (input.hasName && input.name !== undefined) {
    if (typeof input.name !== "string") throw new ServiceError("INVALID_REQUEST");
    const trimmedName = input.name.trim();
    if (trimmedName.length === 0 || trimmedName.length > MAX_NAME_LENGTH) {
      throw new ServiceError("INVALID_REQUEST");
    }
    nextUser.name = trimmedName;
  }

  if (input.hasGender && input.gender !== undefined) {
    if (typeof input.gender !== "string" || !SET_GENDERS.has(input.gender as Gender)) {
      throw new ServiceError("INVALID_REQUEST");
    }
    nextUser.gender = input.gender as Gender;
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
    nextUser.heightCm = input.heightCm;
  }

  if (input.hasColorCode && input.colorCode !== undefined) {
    if (typeof input.colorCode !== "string" || !SET_COLOR_CODES.has(input.colorCode as ColorCode)) {
      throw new ServiceError("INVALID_REQUEST");
    }
    nextUser.colorCode = input.colorCode as ColorCode;
  } else if (!nextUser.colorCode && nextUser.gender) {
    nextUser.colorCode = resolveDefaultColorCode({ gender: nextUser.gender });
  }

  if (input.hasArea && input.area !== undefined) {
    if (input.area === null) {
      nextUser.area = null;
    } else if (typeof input.area === "string" && input.area.trim().length > 0 && input.area.trim().length <= MAX_AREA_LENGTH) {
      nextUser.area = input.area.trim();
    } else {
      throw new ServiceError("INVALID_REQUEST");
    }
  }

  if (input.hasTargetWeightKg && input.targetWeightKg !== undefined) {
    if (input.targetWeightKg === null) {
      nextUser.targetWeightKg = null;
    } else if (typeof input.targetWeightKg === "number" && isValidWeightStep({ weightKg: input.targetWeightKg })) {
      nextUser.targetWeightKg = input.targetWeightKg;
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

  // 4. プロフィールと（指定があれば）当日の体重記録を保存する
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

  // 5. 更新後のプロフィール・BMI・体型ステージ・ペア状態を返す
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
