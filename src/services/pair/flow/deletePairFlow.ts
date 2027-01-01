import { ServiceError } from "../../../errors/errorDefinitions";
import { PAIR_END_UNPAIRED } from "../../../constants";
import type { PairRepository } from "../../../repositories/pairRepository";
import type { WeeklyResultRepository } from "../../../repositories/weeklyResultRepository";
import { toDeletePairFlowOutput, type DeletePairFlowInput, type DeletePairFlowOutput } from "../models";

export async function runDeletePairFlow(
  input: DeletePairFlowInput,
  repository: PairRepository,
  weeklyResultRepository?: WeeklyResultRepository,
  now: Date = new Date(),
): Promise<DeletePairFlowOutput> {
  // 1. 認証済みのユーザーIDがあるかを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  const userId = input.userId;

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
  if (weeklyResultRepository) {
    const endedAt = now.toISOString();
    await weeklyResultRepository.endPairMembership({ userId: pair.userAId, endedAt, endReason: PAIR_END_UNPAIRED });
    if (pair.userBId !== null) {
      await weeklyResultRepository.endPairMembership({ userId: pair.userBId, endedAt, endReason: PAIR_END_UNPAIRED });
    }
  }

  // 4. 解除後の状態を返す
  return toDeletePairFlowOutput();
}
