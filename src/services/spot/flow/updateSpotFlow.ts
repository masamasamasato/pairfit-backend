import { MAX_SPOT_MEMO_LENGTH, MAX_SPOT_NAME_LENGTH } from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { MediaStorageRepository } from "../../../repositories/mediaStorageRepository";
import type { SpotRepository } from "../../../repositories/spotRepository";
import { isValidSpotS3Key } from "../logic/spotLogic";
import { toSpotOutput, toUpdateSpotFlowOutput, type UpdateSpotFlowInput, type UpdateSpotFlowOutput } from "../models";

export async function runUpdateSpotFlow(
  input: UpdateSpotFlowInput,
  repository: SpotRepository,
  mediaStorage: MediaStorageRepository,
): Promise<UpdateSpotFlowOutput> {
  // 1. 認証済みのユーザーID・スポットID・本文を検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  if (typeof input.spotId !== "string" || input.spotId.trim().length === 0 || !input.isValidBody) {
    throw new ServiceError("INVALID_REQUEST");
  }
  const userId = input.userId;
  const spotId = input.spotId.trim();

  // 2. 本人のペア範囲から対象スポットを取得する（他ペアや未存在は 404）
  const user = await repository.findUser({ userId });
  const scopeId = user?.pairId ?? userId;
  const existing = await repository.findSpotByScope({ scopeId, spotId });
  if (!existing) {
    throw new ServiceError("SPOT_NOT_FOUND");
  }

  // 3. 送られた項目だけを検証して反映する
  const nextSpot = { ...existing, listPhotoS3Keys: [...existing.listPhotoS3Keys] };
  if (input.hasName && input.name !== undefined) {
    if (typeof input.name !== "string") throw new ServiceError("INVALID_REQUEST");
    const trimmedName = input.name.trim();
    if (trimmedName.length === 0 || trimmedName.length > MAX_SPOT_NAME_LENGTH) {
      throw new ServiceError("INVALID_REQUEST");
    }
    nextSpot.name = trimmedName;
  }

  if (input.hasMemo && input.memo !== undefined) {
    if (input.memo === null) {
      nextSpot.memo = null;
    } else if (typeof input.memo === "string" && input.memo.length <= MAX_SPOT_MEMO_LENGTH) {
      nextSpot.memo = input.memo;
    } else {
      throw new ServiceError("INVALID_REQUEST");
    }
  }

  if (input.hasPhotoS3Keys && input.listPhotoS3Keys !== undefined) {
    if (
      !Array.isArray(input.listPhotoS3Keys)
      || !input.listPhotoS3Keys.every((s3Key) => isValidSpotS3Key({ s3Key, scopeId }))
    ) {
      throw new ServiceError("INVALID_REQUEST");
    }
    nextSpot.listPhotoS3Keys = [...input.listPhotoS3Keys];
  }

  // 4. 更新したスポットを保存して返す
  const saved = await repository.saveSpot({ scopeId, spot: nextSpot });
  return toUpdateSpotFlowOutput(toSpotOutput(saved, mediaStorage));
}
