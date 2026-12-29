import { ServiceError } from "../../../errors/errorDefinitions";
import type { WeightRepository } from "../../../repositories/weightRepository";
import { isValidCalendarDate } from "../logic/weightLogic";
import type { DeleteWeightFlowInput, DeleteWeightFlowOutput } from "../models";

export async function runDeleteWeightFlow(
  input: DeleteWeightFlowInput,
  repository: WeightRepository,
): Promise<DeleteWeightFlowOutput> {
  // 1. 認証済みのユーザーIDと削除対象の日付を検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  if (!isValidCalendarDate({ dateText: input.recordedDate })) {
    throw new ServiceError("INVALID_REQUEST");
  }

  // 2. 本人の指定日の体重記録を削除する（存在しなければ 404）
  const deleted = await repository.deleteWeightLog({
    userId: input.userId,
    recordedDate: input.recordedDate as string,
  });
  if (!deleted) {
    throw new ServiceError("WEIGHT_LOG_NOT_FOUND");
  }
}
