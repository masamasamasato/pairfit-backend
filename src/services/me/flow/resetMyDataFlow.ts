import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { MeRepository } from "../../../repositories/meRepository";
import type { WalkingDistanceRepository } from "../../../repositories/walkingDistanceRepository";
import { sharedWalkingDistanceRepository } from "../../../repositories/inMemoryWalkingDistanceRepository";
import { assertAccountWritable } from "../../account/accountAccess";
import { toResetMyDataFlowOutput, type ResetMyDataFlowInput, type ResetMyDataFlowOutput } from "../models";

export async function runResetMyDataFlow(
  input: ResetMyDataFlowInput,
  repository: MeRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
  walkingDistanceRepository: WalkingDistanceRepository = sharedWalkingDistanceRepository,
): Promise<ResetMyDataFlowOutput> {
  // 1. 認証済みのユーザーIDがあるかを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  const userId = input.userId;
  await assertAccountWritable(userId, deletionRepository, input.now);

  // 2. プロフィールとペア連携を残し、自分の体重記録・散歩記録・歩行距離・旅チャレンジの進捗を削除する
  const [deletedWeightLogs, deletedWalkSessions, travelChallengesReset] = await Promise.all([
    repository.deleteAllWeightLogs({ userId }),
    repository.deleteAllWalkSessions({ userId }),
    repository.resetTravelChallenges({ userId }),
    walkingDistanceRepository.deleteAllWalkingDistances({ userId }),
  ]);

  // 3. リセット結果を返す
  return toResetMyDataFlowOutput({
    deletedWeightLogs,
    deletedWalkSessions,
    travelChallengesReset,
    resetAt: input.now,
  });
}
