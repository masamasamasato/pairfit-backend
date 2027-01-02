import { MAP_DELETION_STATUS_BY_NAME } from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import type { AppleAuthRepository } from "../../../repositories/appleAuthRepository";
import type { MeRepository } from "../../../repositories/meRepository";
import type { PairRepository } from "../../../repositories/pairRepository";
import type { SpotRepository } from "../../../repositories/spotRepository";
import type { AccountDeletionJobRecord } from "../../../repositories/models";
import { assertAccountReadable } from "../accountAccess";
import { isDeletionWaitElapsed, isValidDeletionSecret } from "../logic/accountDeletionLogic";
import { toDeleteAccountFlowOutput, type DeleteAccountFlowInput, type DeleteAccountFlowOutput } from "../models";

export async function runDeleteAccountFlow(
  input: DeleteAccountFlowInput,
  deletionRepository: AccountDeletionRepository,
  appleAuthRepository: AppleAuthRepository,
  meRepository: MeRepository,
  pairRepository: PairRepository,
  spotRepository: SpotRepository,
): Promise<DeleteAccountFlowOutput> {
  // 1. 再試行キーの形式を認証より先に検証する
  if (!isValidDeletionSecret({ value: input.requestKey })) {
    throw new ServiceError("INVALID_REQUEST");
  }
  const requestKey = input.requestKey as string;
  const userId = typeof input.userId === "string" && input.userId.length > 0 ? input.userId : null;

  // 2. 既存ジョブをキーまたは利用者で探す
  const jobByKey = await deletionRepository.findJobByRequestKey({ requestKey });
  const jobByUser = userId ? await deletionRepository.findJobByUser({ userId }) : null;
  if (!jobByKey && !userId) {
    throw new ServiceError("UNAUTHORIZED");
  }
  if (jobByKey && userId && jobByKey.userId !== userId) {
    throw new ServiceError("UNAUTHORIZED");
  }
  if (userId && !jobByKey) {
    await assertAccountReadable(userId, deletionRepository, input.now);
  }

  let job = jobByKey ?? jobByUser;
  if (!job) {
    if (!userId) throw new ServiceError("UNAUTHORIZED");
    job = {
      deletionId: input.deletionIdFactory(),
      userId,
      deletionReceipt: input.deletionReceiptFactory(),
      status: MAP_DELETION_STATUS_BY_NAME.PENDING,
      deletionStarted: false,
      listRequestKeys: [],
      appleRefreshToken: null,
      appleRevoked: false,
      startedAt: null,
      completedAt: null,
      lastUploadExpiresAt: null,
    };
  }
  if (!job.listRequestKeys.includes(requestKey)) {
    job = { ...job, listRequestKeys: [...job.listRequestKeys, requestKey] };
  }

  // 3. すでに受け付けたジョブは、待ちが終わっていれば完了させて同じ結果を返す
  if (job.deletionStarted && job.status !== MAP_DELETION_STATUS_BY_NAME.FAILED) {
    job = await finishDeletionIfReady(job, input.now, deletionRepository, meRepository);
    await deletionRepository.saveJob({ job });
    return toDeleteAccountFlowOutput(job);
  }

  // 4. Apple の取り消しが必要なら、202 の前に済ませる
  const user = await meRepository.findUser({ userId: job.userId });
  job = await revokeAppleIfNeeded(job, user?.usesAppleSignIn === true, user?.appleSubject ?? null, input.appleAuthorizationCode, appleAuthRepository, deletionRepository);

  // 5. 削除を始め、本人データとペアを消し、写真キーを拒否する
  job = {
    ...job,
    status: MAP_DELETION_STATUS_BY_NAME.PENDING,
    deletionStarted: true,
    startedAt: job.startedAt ?? input.now,
  };
  await deletionRepository.saveJob({ job });
  await deleteOwnedData(job.userId, meRepository, pairRepository, spotRepository, deletionRepository);
  job = await finishDeletionIfReady(job, input.now, deletionRepository, meRepository);
  await deletionRepository.saveJob({ job });
  return toDeleteAccountFlowOutput(job);
}

async function revokeAppleIfNeeded(
  job: AccountDeletionJobRecord,
  usesAppleSignIn: boolean,
  appleSubject: string | null,
  appleAuthorizationCode: unknown,
  appleAuthRepository: AppleAuthRepository,
  deletionRepository: AccountDeletionRepository,
): Promise<AccountDeletionJobRecord> {
  if (!usesAppleSignIn || job.appleRevoked) return job;
  let refreshToken = job.appleRefreshToken;
  if (!refreshToken) {
    if (typeof appleAuthorizationCode !== "string" || appleAuthorizationCode.length === 0) {
      throw new ServiceError("APPLE_AUTHORIZATION_CODE_REQUIRED");
    }
    const exchanged = await appleAuthRepository.exchangeAuthorizationCode({ authorizationCode: appleAuthorizationCode });
    if (!exchanged) {
      throw new ServiceError("APPLE_AUTHORIZATION_CODE_INVALID");
    }
    if (appleSubject != null && exchanged.appleSubject !== appleSubject) {
      throw new ServiceError("APPLE_SUBJECT_MISMATCH");
    }
    refreshToken = exchanged.refreshToken;
    job = { ...job, appleRefreshToken: refreshToken };
    await deletionRepository.saveJob({ job });
  }
  const revoked = await appleAuthRepository.revokeToken({ refreshToken });
  if (!revoked) {
    const failed = {
      ...job,
      status: MAP_DELETION_STATUS_BY_NAME.FAILED,
      deletionStarted: false,
      appleRefreshToken: refreshToken,
    };
    await deletionRepository.saveJob({ job: failed });
    throw new ServiceError("APPLE_REVOKE_FAILED");
  }
  return { ...job, appleRevoked: true, appleRefreshToken: null };
}

async function deleteOwnedData(
  userId: string,
  meRepository: MeRepository,
  pairRepository: PairRepository,
  spotRepository: SpotRepository,
  deletionRepository: AccountDeletionRepository,
): Promise<void> {
  const user = await meRepository.findUser({ userId });
  const pair = await pairRepository.findPairByUser({ userId });
  const scopeId = user?.pairId ?? pair?.pairId ?? userId;
  const listSpots = await spotRepository.listSpotsByScope({ scopeId });
  for (const spot of listSpots) {
    if (spot.createdByUserId !== userId) continue;
    for (const s3Key of spot.listPhotoS3Keys) {
      await deletionRepository.savePhotoKeyBlock({ s3Key });
    }
    await spotRepository.deleteSpotByScope({ scopeId, spotId: spot.spotId });
  }
  await meRepository.deleteAllWeightLogs({ userId });
  await meRepository.deleteAllWalkSessions({ userId });
  await meRepository.resetTravelChallenges({ userId });
  if (pair) {
    if (pair.userAId === userId && pair.inviteCode) {
      await pairRepository.savePair({ pair: { ...pair, inviteCode: null, expiresAt: null } });
    }
    const partnerId = pair.userAId === userId ? pair.userBId : pair.userAId;
    if (partnerId) {
      await pairRepository.updateUserPairId({ userId: partnerId, pairId: null });
    }
    await pairRepository.deletePair({ pairId: pair.pairId });
  }
}

async function finishDeletionIfReady(
  job: AccountDeletionJobRecord,
  now: string,
  deletionRepository: AccountDeletionRepository,
  meRepository: MeRepository,
): Promise<AccountDeletionJobRecord> {
  if (!isDeletionWaitElapsed({ startedAt: job.startedAt, lastUploadExpiresAt: job.lastUploadExpiresAt, now })) {
    return job;
  }
  await meRepository.deleteUser({ userId: job.userId });
  await deletionRepository.saveDeletedAccount({ account: { userId: job.userId, completedAt: now } });
  return {
    ...job,
    status: MAP_DELETION_STATUS_BY_NAME.COMPLETED,
    completedAt: now,
    appleRefreshToken: null,
  };
}
