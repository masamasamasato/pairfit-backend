import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { WeightRepository } from "../../../repositories/weightRepository";
import { assertAccountWritable } from "../../account/accountAccess";
import { isValidWeightStep } from "../../me/logic/meLogic";
import { isValidCalendarDate } from "../logic/weightLogic";
import { toSaveWeightFlowOutput, type SaveWeightFlowInput, type SaveWeightFlowOutput } from "../models";

export async function runSaveWeightFlow(
  input: SaveWeightFlowInput,
  repository: WeightRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
): Promise<SaveWeightFlowOutput> {
  // 1. 認証済みのユーザーIDとリクエスト本文を検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  await assertAccountWritable(input.userId, deletionRepository, input.now);
  if (!input.isValidBody || !isValidCalendarDate({ dateText: input.recordedDate })) {
    throw new ServiceError("INVALID_REQUEST");
  }
  if (typeof input.weightKg !== "number" || !isValidWeightStep({ weightKg: input.weightKg })) {
    throw new ServiceError("INVALID_WEIGHT");
  }

  // 2. 指定日の体重記録を保存する（同日の記録があれば上書き）
  const saved = await repository.saveWeightLog({
    userId: input.userId,
    weightLog: {
      recordedDate: input.recordedDate as string,
      weightKg: input.weightKg,
      updatedAt: input.now,
    },
  });

  // 3. 保存した体重記録を返す
  return toSaveWeightFlowOutput({
    recordedDate: saved.recordedDate,
    weightKg: saved.weightKg,
    updatedAt: saved.updatedAt ?? input.now,
  });
}
