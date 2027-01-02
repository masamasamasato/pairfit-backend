import { MAX_SPOT_MEMO_LENGTH, MAX_SPOT_NAME_LENGTH } from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { MediaStorageRepository } from "../../../repositories/mediaStorageRepository";
import type { UpdateSpotByScopeInput } from "../../../repositories/models";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { SpotRepository } from "../../../repositories/spotRepository";
import { assertAccountWritable, assertPhotoKeysWritable } from "../../account/accountAccess";
import { isValidSpotS3Key } from "../logic/spotLogic";
import { toSpotOutput, toUpdateSpotFlowOutput, type UpdateSpotFlowInput, type UpdateSpotFlowOutput } from "../models";

export async function runUpdateSpotFlow(
  input: UpdateSpotFlowInput,
  repository: SpotRepository,
  mediaStorage: MediaStorageRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
): Promise<UpdateSpotFlowOutput> {
  // 1. 認証済みのユーザーID・スポットID・本文を検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  await assertAccountWritable(input.userId, deletionRepository, new Date().toISOString());
  if (typeof input.spotId !== "string" || input.spotId.trim().length === 0 || !input.isValidBody) {
    throw new ServiceError("INVALID_REQUEST");
  }
  const userId = input.userId;
  const spotId = input.spotId.trim();

  // 2. 本人のペア範囲を確定し、送られた項目だけを検証して更新内容を作る
  const user = await repository.findUser({ userId });
  const scopeId = user?.pairId ?? userId;
  const patch: UpdateSpotByScopeInput["patch"] = {};

  if (input.hasName && input.name !== undefined) {
    if (typeof input.name !== "string") throw new ServiceError("INVALID_REQUEST");
    const trimmedName = input.name.trim();
    // 上限は OpenAPI の maxLength と同じくトリム前の文字数で判定する
    if (trimmedName.length === 0 || Array.from(input.name).length > MAX_SPOT_NAME_LENGTH) {
      throw new ServiceError("INVALID_REQUEST");
    }
    patch.name = trimmedName;
  }

  if (input.hasMemo && input.memo !== undefined) {
    if (input.memo === null) {
      patch.memo = null;
    } else if (typeof input.memo === "string" && Array.from(input.memo).length <= MAX_SPOT_MEMO_LENGTH) {
      patch.memo = input.memo;
    } else {
      throw new ServiceError("INVALID_REQUEST");
    }
  }

  if (input.hasPhotoS3Keys && input.listPhotoS3Keys !== undefined) {
    const current = await repository.findSpotByScope({ scopeId, spotId });
    if (
      !Array.isArray(input.listPhotoS3Keys)
      || !input.listPhotoS3Keys.every((s3Key) =>
        current?.listPhotoS3Keys.includes(s3Key) === true || isValidSpotS3Key({ s3Key, scopeId }),
      )
    ) {
      throw new ServiceError("INVALID_REQUEST");
    }
    patch.listPhotoS3Keys = [...input.listPhotoS3Keys];
    await assertPhotoKeysWritable(patch.listPhotoS3Keys, deletionRepository);
  }

  // 3. 送信項目だけを原子的に部分更新する（他ペアや未存在は 404）
  const updated = await repository.updateSpotByScope({ scopeId, spotId, patch });
  if (!updated) {
    throw new ServiceError("SPOT_NOT_FOUND");
  }

  // 4. 更新後のスポットを返す
  return toUpdateSpotFlowOutput(toSpotOutput(updated, mediaStorage));
}
