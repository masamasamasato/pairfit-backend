import { ServiceError } from "../../../errors/errorDefinitions";
import type { MediaStorageRepository } from "../../../repositories/mediaStorageRepository";
import type { WalkRepository } from "../../../repositories/walkRepository";
import { buildMapSpotsByWalkId, findThumbnailKey } from "../logic/walkLogic";
import { toListWalksFlowOutput, toListWalksSummaryOutput, type ListWalksFlowInput, type ListWalksFlowOutput } from "../models";

export async function runListWalksFlow(
  input: ListWalksFlowInput,
  repository: WalkRepository,
  mediaStorage: MediaStorageRepository,
): Promise<ListWalksFlowOutput> {
  // 1. 認証済みのユーザーIDがあるかを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  const userId = input.userId;

  // 2. 本人のプロフィールと散歩記録を取得する
  const [user, listWalkSessions] = await Promise.all([
    repository.findUser({ userId }),
    repository.listWalkSessions({ userId }),
  ]);

  // 3. スポット一覧を取得し、散歩IDごとの Map を作る
  const scopeId = user?.pairId ?? userId;
  const listSpots = await repository.listSpotsByScope({ scopeId });
  const mapSpotsByWalkId = buildMapSpotsByWalkId({ listSpots });

  // 4. 散歩記録を新しい順に並べ、スポット数とサムネイルURLを付けて返す
  const listSortedWalks = [...listWalkSessions].sort((earlier, later) =>
    Date.parse(later.startedAt) - Date.parse(earlier.startedAt),
  );
  const listSummaries = listSortedWalks.map((walk) => {
    const listWalkSpots = walk.walkId ? (mapSpotsByWalkId.get(walk.walkId) ?? []) : [];
    const thumbnailKey = findThumbnailKey({ listSpots: listWalkSpots });
    const thumbnailUrl = thumbnailKey ? mediaStorage.buildViewUrl({ s3Key: thumbnailKey }) : null;
    return toListWalksSummaryOutput({
      walk,
      spotCount: listWalkSpots.length,
      thumbnailUrl,
    });
  });

  return toListWalksFlowOutput(listSummaries);
}
