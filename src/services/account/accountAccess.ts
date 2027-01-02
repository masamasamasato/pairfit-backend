import { ServiceError } from "../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../repositories/accountDeletionRepository";
import { isReceiptExpired } from "./logic/accountDeletionLogic";

export async function assertAccountReadable(
  userId: string,
  deletionRepository: AccountDeletionRepository,
  now: string,
): Promise<void> {
  const deleted = await deletionRepository.findDeletedAccount({ userId });
  if (!deleted) return;
  if (isReceiptExpired({ completedAt: deleted.completedAt, now })) {
    throw new ServiceError("UNAUTHORIZED");
  }
  throw new ServiceError("ACCOUNT_DELETED");
}

export async function assertAccountWritable(
  userId: string,
  deletionRepository: AccountDeletionRepository,
  now: string,
): Promise<void> {
  await assertAccountReadable(userId, deletionRepository, now);
  const job = await deletionRepository.findJobByUser({ userId });
  if (job?.deletionStarted) {
    throw new ServiceError("ACCOUNT_DELETION_IN_PROGRESS");
  }
}

export async function assertPhotoKeysWritable(
  listPhotoS3Keys: string[],
  deletionRepository: AccountDeletionRepository,
): Promise<void> {
  for (const s3Key of listPhotoS3Keys) {
    const inProgress = await deletionRepository.isPhotoKeyDeletionInProgress({ s3Key });
    if (inProgress) {
      throw new ServiceError("ACCOUNT_DELETION_IN_PROGRESS");
    }
    const blocked = await deletionRepository.isPhotoKeyBlocked({ s3Key });
    if (blocked) {
      throw new ServiceError("PHOTO_KEY_DELETED");
    }
  }
}
