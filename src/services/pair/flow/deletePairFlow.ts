import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { PairRepository } from "../../../repositories/pairRepository";
import type { WeeklyResultRepository } from "../../../repositories/weeklyResultRepository";
import { sharedWeeklyResultRepository } from "../../../repositories/inMemoryWeeklyResultRepository";
import { assertAccountWritable } from "../../account/accountAccess";
import { toDeletePairFlowOutput, type DeletePairFlowInput, type DeletePairFlowOutput } from "../models";

export async function runDeletePairFlow(
  input: DeletePairFlowInput,
  repository: PairRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
  weeklyResultRepository: WeeklyResultRepository = sharedWeeklyResultRepository,
): Promise<DeletePairFlowOutput> {
  // 1. 認証済みのユーザーIDがあるかを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  const userId = input.userId;
  await assertAccountWritable(userId, deletionRepository, new Date().toISOString());

  // 2. 本人のペア情報を取得する（未連携なら 404）
  const pair = await repository.findPairByUser({ userId });
  if (!pair) {
    throw new ServiceError("PAIR_NOT_FOUND");
  }

  // 3. ペアを削除し、参加していたユーザーの pairId を解除する
  await repository.deletePair({ pairId: pair.pairId });
  const listUpdates = [repository.updateUserPairId({ userId: pair.userAId, pairId: null })];
  if (pair.userBId !== null) {
    listUpdates.push(repository.updateUserPairId({ userId: pair.userBId, pairId: null }));
  }
  await Promise.all(listUpdates);
  await weeklyResultRepository.closeMembership({ userId, unpairedAt: input.now.toISOString() });

  // 4. 解除後の状態を返す
  return toDeletePairFlowOutput();
}
