import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { WalkRepository } from "../../../repositories/walkRepository";
import type { TravelChallengeRepository } from "../../../repositories/travelChallengeRepository";
import { sharedTravelChallengeRepository } from "../../../repositories/inMemoryTravelChallengeRepository";
import { refreshTravelDistance } from "../../travelChallenge/flow/refreshTravelDistanceFlow";
import type { PairRepository } from "../../../repositories/pairRepository";
import type { WalkingDistanceRepository } from "../../../repositories/walkingDistanceRepository";
import type { WeeklyResultRepository } from "../../../repositories/weeklyResultRepository";
import { sharedWalkingDistanceRepository } from "../../../repositories/inMemoryWalkingDistanceRepository";
import { sharedWeeklyResultRepository } from "../../../repositories/inMemoryWeeklyResultRepository";
import { assertAccountWritable } from "../../account/accountAccess";
import { confirmLastWeekBeforeChange } from "../../home/flow/confirmWeeklyResultFlow";
import type { DeleteWalkFlowInput, DeleteWalkFlowOutput } from "../models";

export async function runDeleteWalkFlow(
  input: DeleteWalkFlowInput,
  repository: WalkRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
  weeklyResultRepository: WeeklyResultRepository = sharedWeeklyResultRepository,
  walkingDistanceRepository: WalkingDistanceRepository = sharedWalkingDistanceRepository,
  pairRepository?: PairRepository,
  now: Date = new Date(),
  travelChallengeRepository: TravelChallengeRepository = sharedTravelChallengeRepository,
): Promise<DeleteWalkFlowOutput> {
  // 1. 認証済みのユーザーIDと散歩IDを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  await assertAccountWritable(input.userId, deletionRepository, new Date().toISOString());
  if (typeof input.walkId !== "string" || input.walkId.trim().length === 0) {
    throw new ServiceError("INVALID_REQUEST");
  }
  const userId = input.userId;
  const walkId = input.walkId.trim();
  if (pairRepository) {
    await confirmLastWeekBeforeChange(
      userId,
      now,
      weeklyResultRepository,
      pairRepository,
      repository,
      walkingDistanceRepository,
    );
  }

  // 2. 本人のスコープを先に確定する
  const user = await repository.findUser({ userId });
  const scopeId = user?.pairId ?? userId;

  // 3. 本人の散歩記録の削除と旅チャレンジ累計距離の減算を同一操作で実行する（未存在・他ユーザーは 404）
  const deletedWalk = await repository.deleteWalkSession({ userId, scopeId, walkId });
  if (!deletedWalk) {
    throw new ServiceError("WALK_NOT_FOUND");
  }
  await refreshTravelDistance({
    userId,
    scopeId,
    travelChallengeRepository,
    walkRepository: repository,
    walkingDistanceRepository,
  });
}
