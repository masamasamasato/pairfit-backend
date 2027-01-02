import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { WalkingDistanceRepository } from "../../../repositories/walkingDistanceRepository";
import type { TravelChallengeRepository } from "../../../repositories/travelChallengeRepository";
import { sharedTravelChallengeRepository } from "../../../repositories/inMemoryTravelChallengeRepository";
import { refreshTravelDistance } from "../../travelChallenge/flow/refreshTravelDistanceFlow";
import type { PairRepository } from "../../../repositories/pairRepository";
import type { WalkRepository } from "../../../repositories/walkRepository";
import type { WeeklyResultRepository } from "../../../repositories/weeklyResultRepository";
import { sharedWeeklyResultRepository } from "../../../repositories/inMemoryWeeklyResultRepository";
import { confirmLastWeekIfReady, isWeeklyWriteClosed } from "../../home/flow/confirmWeeklyResultFlow";
import { jstDateOf } from "../../home/logic/weeklyResultLogic";
import { assertAccountWritable } from "../../account/accountAccess";
import { isValidCalendarDate } from "../../weight/logic/weightLogic";
import { isValidWalkingDistanceKm, isWalkingDistanceDateAllowed } from "../logic/walkingDistanceLogic";
import type { SaveWalkingDistanceFlowInput, SaveWalkingDistanceFlowOutput } from "../models";

export async function runSaveWalkingDistanceFlow(
  input: SaveWalkingDistanceFlowInput,
  repository: WalkingDistanceRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
  weeklyResultRepository: WeeklyResultRepository = sharedWeeklyResultRepository,
  walkRepository?: WalkRepository,
  pairRepository?: PairRepository,
  travelChallengeRepository: TravelChallengeRepository = sharedTravelChallengeRepository,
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
  if (await isWeeklyWriteClosed(input.userId, input.recordedDate as string, input.today, new Date(input.now), weeklyResultRepository)) {
    throw new ServiceError("WEEKLY_RESULT_CLOSED");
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

  if (walkRepository && pairRepository && input.recordedDate === input.today && jstDateOf(input.now) === input.today) {
    const weekday = new Date(`${input.today}T00:00:00Z`).getUTCDay();
    if (weekday === 1) {
      await confirmLastWeekIfReady(
        input.userId,
        input.today,
        new Date(input.now),
        weeklyResultRepository,
        pairRepository,
        walkRepository,
        repository,
      );
    }
  }

  if (walkRepository) {
    const user = await walkRepository.findUser({ userId: input.userId });
    await refreshTravelDistance({
      userId: input.userId,
      scopeId: user?.pairId ?? input.userId,
      travelChallengeRepository,
      walkRepository,
      walkingDistanceRepository: repository,
    });
  }

  // 3. 保存した歩行距離を返す
  return {
    recordedDate: saved.recordedDate,
    distanceKm: saved.distanceKm,
    source: saved.source,
    updatedAt: saved.updatedAt,
  };
}
