import { ServiceError } from "../../../errors/errorDefinitions";
import type { MediaStorageRepository } from "../../../repositories/mediaStorageRepository";
import type { SpotRepository } from "../../../repositories/spotRepository";
import { toListSpotsFlowOutput, toSpotOutput, type ListSpotsFlowInput, type ListSpotsFlowOutput } from "../models";

export async function runListSpotsFlow(
  input: ListSpotsFlowInput,
  repository: SpotRepository,
  mediaStorage: MediaStorageRepository,
): Promise<ListSpotsFlowOutput> {
  // 1. 認証済みのユーザーIDがあるかを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  const userId = input.userId;

  // 2. 本人のペア範囲（未連携なら本人ID）のスポット一覧を取得する
  const user = await repository.findUser({ userId });
  const scopeId = user?.pairId ?? userId;
  const listSpots = await repository.listSpotsByScope({ scopeId });

  // 3. 新しい順に並べ、メディアに CloudFront 閲覧URL を付けて返す
  const listSorted = [...listSpots].sort((earlier, later) =>
    Date.parse(later.createdAt) - Date.parse(earlier.createdAt),
  );
  return toListSpotsFlowOutput(listSorted.map((spot) => toSpotOutput(spot, mediaStorage)));
}
