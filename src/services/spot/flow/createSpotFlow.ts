import {
  MAX_LATITUDE,
  MAX_LONGITUDE,
  MAX_SPOT_MEMO_LENGTH,
  MAX_SPOT_NAME_LENGTH,
  MIN_LATITUDE,
  MIN_LONGITUDE,
} from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { MediaStorageRepository } from "../../../repositories/mediaStorageRepository";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { SpotRepository } from "../../../repositories/spotRepository";
import { assertAccountWritable, assertPhotoKeysWritable } from "../../account/accountAccess";
import { isValidSpotS3Key } from "../logic/spotLogic";
import { toCreateSpotFlowOutput, toSpotOutput, type CreateSpotFlowInput, type CreateSpotFlowOutput } from "../models";

export async function runCreateSpotFlow(
  input: CreateSpotFlowInput,
  repository: SpotRepository,
  mediaStorage: MediaStorageRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
): Promise<CreateSpotFlowOutput> {
  // 1. 認証済みのユーザーIDと必須入力を検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  await assertAccountWritable(input.userId, deletionRepository, input.now);
  if (!input.isValidBody || typeof input.name !== "string") {
    throw new ServiceError("INVALID_REQUEST");
  }
  const trimmedName = input.name.trim();
  // 上限は OpenAPI の maxLength と同じくトリム前の文字数で判定する
  if (trimmedName.length === 0 || Array.from(input.name).length > MAX_SPOT_NAME_LENGTH) {
    throw new ServiceError("INVALID_REQUEST");
  }
  if (
    typeof input.lat !== "number"
    || !Number.isFinite(input.lat)
    || input.lat < MIN_LATITUDE
    || input.lat > MAX_LATITUDE
  ) {
    throw new ServiceError("INVALID_REQUEST");
  }
  if (
    typeof input.lng !== "number"
    || !Number.isFinite(input.lng)
    || input.lng < MIN_LONGITUDE
    || input.lng > MAX_LONGITUDE
  ) {
    throw new ServiceError("INVALID_REQUEST");
  }

  let memo: string | null = null;
  if (input.memo !== undefined && input.memo !== null) {
    if (typeof input.memo !== "string" || Array.from(input.memo).length > MAX_SPOT_MEMO_LENGTH) {
      throw new ServiceError("INVALID_REQUEST");
    }
    memo = input.memo;
  }

  let walkId: string | null = null;
  if (input.walkId !== undefined && input.walkId !== null) {
    if (typeof input.walkId !== "string" || input.walkId.trim().length === 0) {
      throw new ServiceError("INVALID_REQUEST");
    }
    walkId = input.walkId.trim();
  }

  // 2. 本人のペア範囲を確定し、S3キーが自ペア範囲内であることを検証する
  const userId = input.userId;
  const user = await repository.findUser({ userId });
  const scopeId = user?.pairId ?? userId;

  let listPhotoS3Keys: string[] = [];
  if (input.listPhotoS3Keys !== undefined) {
    if (
      !Array.isArray(input.listPhotoS3Keys)
      || !input.listPhotoS3Keys.every((s3Key) => isValidSpotS3Key({ s3Key, scopeId }))
    ) {
      throw new ServiceError("INVALID_REQUEST");
    }
    listPhotoS3Keys = input.listPhotoS3Keys;
  }
  await assertPhotoKeysWritable(listPhotoS3Keys, deletionRepository);

  // 3. スポットを保存し、メディアURL付きで返す
  const saved = await repository.saveSpot({
    scopeId,
    spot: {
      spotId: input.spotIdFactory(),
      pairId: scopeId,
      createdByUserId: userId,
      name: trimmedName,
      lat: input.lat,
      lng: input.lng,
      memo,
      walkId,
      createdAt: input.now,
      listPhotoS3Keys,
    },
  });

  return toCreateSpotFlowOutput(toSpotOutput(saved, mediaStorage));
}
