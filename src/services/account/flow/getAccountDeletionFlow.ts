import { MAP_DELETION_STATUS_BY_NAME } from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import type { MeRepository } from "../../../repositories/meRepository";
import { isDeletionWaitElapsed, isReceiptExpired, isValidDeletionSecret } from "../logic/accountDeletionLogic";
import {
  toGetAccountDeletionFlowOutput,
  type GetAccountDeletionFlowInput,
  type GetAccountDeletionFlowOutput,
} from "../models";

export async function runGetAccountDeletionFlow(
  input: GetAccountDeletionFlowInput,
  deletionRepository: AccountDeletionRepository,
  meRepository: MeRepository,
): Promise<GetAccountDeletionFlowOutput> {
  // 1. receipt があるときは receipt だけで判定する
  if (input.hasDeletionReceipt) {
    if (!isValidDeletionSecret({ value: input.deletionReceipt })) {
      throw new ServiceError("UNAUTHORIZED");
    }
    const job = await deletionRepository.findJobByReceipt({ deletionReceipt: input.deletionReceipt as string });
    if (!job) {
      throw new ServiceError("UNAUTHORIZED");
    }
    const finished = await finishIfReady(job, input.now, deletionRepository, meRepository);
    if (finished.status === MAP_DELETION_STATUS_BY_NAME.COMPLETED && isReceiptExpired({ completedAt: finished.completedAt, now: input.now })) {
      throw new ServiceError("ACCOUNT_DELETED");
    }
    return toGetAccountDeletionFlowOutput(finished);
  }

  // 2. JWT の利用者の唯一のジョブを返す
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  const deleted = await deletionRepository.findDeletedAccount({ userId: input.userId });
  if (deleted) {
    if (isReceiptExpired({ completedAt: deleted.completedAt, now: input.now })) {
      throw new ServiceError("UNAUTHORIZED");
    }
    throw new ServiceError("ACCOUNT_DELETED");
  }
  const job = await deletionRepository.findJobByUser({ userId: input.userId });
  if (!job) {
    throw new ServiceError("ACCOUNT_DELETION_NOT_FOUND");
  }
  const finished = await finishIfReady(job, input.now, deletionRepository, meRepository);
  return toGetAccountDeletionFlowOutput(finished);
}

async function finishIfReady(
  job: Awaited<ReturnType<AccountDeletionRepository["findJobByUser"]>> & object,
  now: string,
  deletionRepository: AccountDeletionRepository,
  meRepository: MeRepository,
) {
  if (job.status === MAP_DELETION_STATUS_BY_NAME.COMPLETED) return job;
  if (!job.deletionStarted) return job;
  if (job.dataDeleted !== true) return job;
  if (!isDeletionWaitElapsed({ startedAt: job.startedAt, lastUploadExpiresAt: job.lastUploadExpiresAt, now })) {
    return job;
  }
  await meRepository.deleteUser({ userId: job.userId });
  await deletionRepository.saveDeletedAccount({ account: { userId: job.userId, completedAt: now } });
  const completed = {
    ...job,
    status: MAP_DELETION_STATUS_BY_NAME.COMPLETED,
    completedAt: now,
  };
  await deletionRepository.saveJob({ job: completed });
  return completed;
}
