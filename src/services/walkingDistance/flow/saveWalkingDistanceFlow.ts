import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { WalkingDistanceRepository } from "../../../repositories/walkingDistanceRepository";
import { assertAccountWritable } from "../../account/accountAccess";
import { isValidCalendarDate } from "../../weight/logic/weightLogic";
import { isValidWalkingDistanceKm, isWalkingDistanceDateAllowed } from "../logic/walkingDistanceLogic";
import type { SaveWalkingDistanceFlowInput, SaveWalkingDistanceFlowOutput } from "../models";

export async function runSaveWalkingDistanceFlow(
  input: SaveWalkingDistanceFlowInput,
  repository: WalkingDistanceRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
): Promise<SaveWalkingDistanceFlowOutput> {
  // 1. 認証済みのユーザーIDとリクエスト本文を検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  await assertAccountWritable(input.userId, deletionRepository, input.now);
  if (!input.isValidBody || !isValidCalendarDate({ dateText: input.recordedDate })) {
    throw new ServiceError("INVALID_REQUEST");
  }
  if (!isWalkingDistanceDateAllowed(input.recordedDate, input.today)) {
    throw new ServiceError("INVALID_REQUEST");
  }
  if (input.source !== "healthkit") {
    throw new ServiceError("INVALID_REQUEST");
  }
  if (!isValidWalkingDistanceKm(input.distanceKm)) {
    throw new ServiceError("INVALID_WALKING_DISTANCE");
  }

  // 2. 同じ日付があれば上書きして保存する
  const saved = await repository.saveWalkingDistance({
    userId: input.userId,
    walkingDistance: {
      recordedDate: input.recordedDate as string,
      distanceKm: input.distanceKm,
      source: "healthkit",
      updatedAt: input.now,
    },
  });

  // 3. 保存した歩行距離を返す
  return {
    recordedDate: saved.recordedDate,
    distanceKm: saved.distanceKm,
    source: saved.source,
    updatedAt: saved.updatedAt,
  };
}
