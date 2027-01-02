import {
  PRESIGNED_CONTENT_TYPE_HEADER,
  PRESIGNED_UPLOAD_EXPIRES_SEC,
  PRESIGNED_UPLOAD_METHOD,
  SAFE_SPOT_ID_PATTERN,
} from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { MediaStorageRepository } from "../../../repositories/mediaStorageRepository";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { SpotRepository } from "../../../repositories/spotRepository";
import { assertAccountWritable } from "../../account/accountAccess";
import { buildUploadS3Key, isAllowedMediaContentType } from "../logic/mediaLogic";
import {
  toCreatePresignedUploadFlowOutput,
  type CreatePresignedUploadFlowInput,
  type CreatePresignedUploadFlowOutput,
} from "../models";

export async function runCreatePresignedUploadFlow(
  input: CreatePresignedUploadFlowInput,
  spotRepository: SpotRepository,
  mediaStorage: MediaStorageRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
): Promise<CreatePresignedUploadFlowOutput> {
  // 1. 認証済みのユーザーIDとリクエスト本文を検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  await assertAccountWritable(input.userId, deletionRepository, new Date().toISOString());
  if (!input.isValidBody) {
    throw new ServiceError("INVALID_REQUEST");
  }
  if (input.mediaType !== "photo" && input.mediaType !== "video") {
    throw new ServiceError("INVALID_REQUEST");
  }
  if (typeof input.contentType !== "string") throw new ServiceError("INVALID_REQUEST");
  if (!isAllowedMediaContentType({ mediaType: input.mediaType, contentType: input.contentType })) {
    throw new ServiceError("UNSUPPORTED_CONTENT_TYPE");
  }

  let spotId: string | null = null;
  if (input.spotId !== undefined && input.spotId !== null) {
    if (typeof input.spotId !== "string" || !SAFE_SPOT_ID_PATTERN.test(input.spotId)) {
      throw new ServiceError("INVALID_REQUEST");
    }
    spotId = input.spotId;
  }

  // 2. 本人のペア範囲を確定し、アップロード先の S3 キーを組み立てる
  const userId = input.userId;
  const user = await spotRepository.findUser({ userId });
  const scopeId = user?.pairId ?? userId;
  const s3Key = buildUploadS3Key({
    scopeId,
    spotId,
    mediaType: input.mediaType,
    contentType: input.contentType,
    fileId: input.fileIdFactory(),
  });

  // 3. Content-Type と有効期限を制限した署名付き PUT URL を発行して返す
  await deletionRepository.savePhotoKeyOwner({ s3Key, userId });
  const uploadUrl = await mediaStorage.createPresignedUploadUrl({
    s3Key,
    contentType: input.contentType,
    expiresInSec: PRESIGNED_UPLOAD_EXPIRES_SEC,
  });

  return toCreatePresignedUploadFlowOutput({
    uploadUrl,
    method: PRESIGNED_UPLOAD_METHOD,
    headers: { [PRESIGNED_CONTENT_TYPE_HEADER]: input.contentType },
    s3Key,
    expiresInSec: PRESIGNED_UPLOAD_EXPIRES_SEC,
  });
}
