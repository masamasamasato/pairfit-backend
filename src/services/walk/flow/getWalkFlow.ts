import { ServiceError } from "../../../errors/errorDefinitions";
import type { MediaStorageRepository } from "../../../repositories/mediaStorageRepository";
import type { WalkRepository } from "../../../repositories/walkRepository";
import { calcAveragePaceSecPerKm, resolveMediaType } from "../logic/walkLogic";
import { toGetWalkFlowOutput, type GetWalkFlowInput, type GetWalkFlowOutput } from "../models";

export async function runGetWalkFlow(
  input: GetWalkFlowInput,
  repository: WalkRepository,
  mediaStorage: MediaStorageRepository,
): Promise<GetWalkFlowOutput> {
  // 1. 認証済みのユーザーIDと散歩IDを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  if (typeof input.walkId !== "string" || input.walkId.trim().length === 0) {
    throw new ServiceError("INVALID_REQUEST");
  }
  const userId = input.userId;
  const walkId = input.walkId.trim();

  // 2. 本人の散歩記録を取得する（他ユーザーの記録や未存在は 404）
  const [user, walk] = await Promise.all([
    repository.findUser({ userId }),
    repository.findWalkSession({ userId, walkId }),
  ]);
  if (!walk) {
    throw new ServiceError("WALK_NOT_FOUND");
  }

  // 3. 散歩に紐づくスポット一覧を取得し、平均ペースとメディアURLを組み立てる
  const scopeId = user?.pairId ?? userId;
  const listAllSpots = await repository.listSpotsByScope({ scopeId });
  const listWalkSpots = listAllSpots.filter((spot) => spot.walkId === walkId);
  const averagePaceSecPerKm = calcAveragePaceSecPerKm({
    distanceM: walk.distanceM,
    durationSec: walk.durationSec ?? 0,
  });

  // 4. 散歩詳細を返す
  return toGetWalkFlowOutput({
    walkId: walk.walkId ?? walkId,
    title: walk.title ?? null,
    startedAt: walk.startedAt,
    endedAt: walk.endedAt,
    distanceM: walk.distanceM,
    durationSec: walk.durationSec ?? 0,
    averagePaceSecPerKm,
    spotCount: listWalkSpots.length,
    routeGeojson: walk.routeGeojson ?? { type: "LineString", coordinates: [] },
    listSpots: listWalkSpots.map((spot) => ({
      spotId: spot.spotId,
      name: spot.name,
      lat: spot.lat,
      lng: spot.lng,
      memo: spot.memo,
      createdByUserId: spot.createdByUserId,
      walkId: spot.walkId,
      createdAt: spot.createdAt,
      listMedia: spot.listPhotoS3Keys.map((s3Key) => ({
        s3Key,
        mediaType: resolveMediaType({ s3Key }),
        url: mediaStorage.buildViewUrl({ s3Key }),
      })),
    })),
  });
}
