import { MAX_WALK_TITLE_LENGTH } from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { MediaStorageRepository } from "../../../repositories/mediaStorageRepository";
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
import { confirmLastWeekIfReady, isWeeklyWriteClosed } from "../../home/flow/confirmWeeklyResultFlow";
import { jstDateOf } from "../../home/logic/weeklyResultLogic";
import { todayInJst } from "../../home/logic/periodDiffLogic";
import { assertAccountWritable } from "../../account/accountAccess";
import { calcAveragePaceSecPerKm, isValidGeoJsonLineString, isValidRfc3339DateTime } from "../logic/walkLogic";
import { toCreateWalkFlowOutput, type CreateWalkFlowInput, type CreateWalkFlowOutput } from "../models";

export async function runCreateWalkFlow(
  input: CreateWalkFlowInput,
  repository: WalkRepository,
  mediaStorage: MediaStorageRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
  weeklyResultRepository: WeeklyResultRepository = sharedWeeklyResultRepository,
  walkingDistanceRepository: WalkingDistanceRepository = sharedWalkingDistanceRepository,
  pairRepository?: PairRepository,
  now: Date = new Date(),
  travelChallengeRepository: TravelChallengeRepository = sharedTravelChallengeRepository,
): Promise<CreateWalkFlowOutput> {
  // 1. 認証済みのユーザーIDとリクエスト本文を検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  await assertAccountWritable(input.userId, deletionRepository, new Date().toISOString());
  if (!input.isValidBody) {
    throw new ServiceError("INVALID_REQUEST");
  }

  let title: string | null = null;
  if (input.title !== undefined && input.title !== null) {
    if (typeof input.title !== "string" || input.title.trim().length > MAX_WALK_TITLE_LENGTH) {
      throw new ServiceError("INVALID_REQUEST");
    }
    title = input.title.trim().length > 0 ? input.title.trim() : null;
  }

  if (!isValidRfc3339DateTime({ dateTimeText: input.startedAt }) || !isValidRfc3339DateTime({ dateTimeText: input.endedAt })) {
    throw new ServiceError("INVALID_REQUEST");
  }
  const startedAt = input.startedAt as string;
  const today = todayInJst({ now });
  if (await isWeeklyWriteClosed(input.userId as string, jstDateOf(startedAt), today, now, weeklyResultRepository)) {
    throw new ServiceError("WEEKLY_RESULT_CLOSED");
  }
  const endedAt = input.endedAt as string;
  const startedMs = Date.parse(startedAt);
  const endedMs = Date.parse(endedAt);
  if (Number.isNaN(startedMs) || Number.isNaN(endedMs) || endedMs < startedMs) {
    throw new ServiceError("INVALID_REQUEST");
  }

  if (typeof input.distanceM !== "number" || !Number.isSafeInteger(input.distanceM) || input.distanceM < 0) {
    throw new ServiceError("INVALID_REQUEST");
  }
  if (typeof input.durationSec !== "number" || !Number.isSafeInteger(input.durationSec) || input.durationSec < 0) {
    throw new ServiceError("INVALID_REQUEST");
  }
  if (!isValidGeoJsonLineString({ routeGeojson: input.routeGeojson })) {
    throw new ServiceError("INVALID_REQUEST");
  }

  let listSpotIds: string[] = [];
  if (input.listSpotIds !== undefined) {
    if (!Array.isArray(input.listSpotIds) || !input.listSpotIds.every((id) => typeof id === "string" && id.length > 0)) {
      throw new ServiceError("INVALID_REQUEST");
    }
    listSpotIds = input.listSpotIds;
  }

  const userId = input.userId;
  const walkId = input.walkIdFactory();
  const routeGeojson = input.routeGeojson as { type: "LineString"; coordinates: [number, number][] };

  // 2. 散歩記録を保存する
  const [user, savedWalk] = await Promise.all([
    repository.findUser({ userId }),
    repository.saveWalkSession({
      userId,
      walk: {
        walkId,
        title,
        startedAt,
        endedAt,
        distanceM: input.distanceM,
        durationSec: input.durationSec,
        routeGeojson,
      },
    }),
  ]);

  // 3. スポットを紐づけ、旅チャレンジの累計距離へ加算する
  const scopeId = user?.pairId ?? userId;
  const [listLinkedSpots] = await Promise.all([
    listSpotIds.length > 0
      ? repository.linkSpotsToWalk({ scopeId, walkId, listSpotIds })
      : Promise.resolve([]),
    repository.addWalkDistanceToTravel({ scopeId, userId, deltaDistanceM: input.distanceM }),
  ]);
  await refreshTravelDistance({
    userId,
    scopeId,
    travelChallengeRepository,
    walkRepository: repository,
    walkingDistanceRepository,
  });

  if (pairRepository && jstDateOf(startedAt) === today && new Date(`${today}T00:00:00Z`).getUTCDay() === 1) {
    await confirmLastWeekIfReady(
      userId,
      today,
      now,
      weeklyResultRepository,
      pairRepository,
      repository,
      walkingDistanceRepository,
    );
  }

  // 4. 平均ペースとメディアURLを付けて散歩詳細を返す
  const averagePaceSecPerKm = calcAveragePaceSecPerKm({
    distanceM: savedWalk.distanceM,
    durationSec: savedWalk.durationSec ?? 0,
  });

  return toCreateWalkFlowOutput({
    walkId,
    walk: savedWalk,
    averagePaceSecPerKm,
    routeGeojson,
    listLinkedSpots,
    mediaStorage,
  });
}
