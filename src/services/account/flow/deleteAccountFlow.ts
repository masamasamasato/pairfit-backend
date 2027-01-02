import { MAP_DELETION_STATUS_BY_NAME } from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import type { AppleAuthRepository } from "../../../repositories/appleAuthRepository";
import type { MeRepository } from "../../../repositories/meRepository";
import type { PairRepository } from "../../../repositories/pairRepository";
import type { SpotRepository } from "../../../repositories/spotRepository";
import type { WalkingDistanceRepository } from "../../../repositories/walkingDistanceRepository";
import type { WeeklyResultRepository } from "../../../repositories/weeklyResultRepository";
import type { WalkRepository } from "../../../repositories/walkRepository";
import { sharedWalkRepository } from "../../../repositories/inMemoryWalkRepository";
import { confirmLastWeekBeforeChange } from "../../home/flow/confirmWeeklyResultFlow";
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
  walkingDistanceRepository: WalkingDistanceRepository,
  weeklyResultRepository: WeeklyResultRepository,
  walkRepository: WalkRepository = sharedWalkRepository,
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
      dataDeleted: false,
    };
  }
  if (!job.listRequestKeys.includes(requestKey)) {
    job = { ...job, listRequestKeys: [...job.listRequestKeys, requestKey] };
  }

  // 3. 削除開始後は、失敗していても残りの削除から再開する
  if (job.deletionStarted) {
    try {
      if (job.dataDeleted !== true) {
        await deleteOwnedData(job, meRepository, pairRepository, spotRepository, deletionRepository, walkingDistanceRepository, weeklyResultRepository, walkRepository, input.now);
        job = { ...job, dataDeleted: true };
      }
      job = { ...job, status: MAP_DELETION_STATUS_BY_NAME.PENDING };
      job = await finishDeletionIfReady(job, input.now, deletionRepository, meRepository);
      await deletionRepository.saveJob({ job });
      return toDeleteAccountFlowOutput(job);
    } catch (error) {
      await deletionRepository.saveJob({
        job: { ...job, status: MAP_DELETION_STATUS_BY_NAME.FAILED, deletionStarted: true },
      });
      throw error;
    }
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
    dataDeleted: false,
  };
  await deletionRepository.saveJob({ job });
  try {
    await deleteOwnedData(job, meRepository, pairRepository, spotRepository, deletionRepository, walkingDistanceRepository, weeklyResultRepository, walkRepository, input.now);
    job = { ...job, dataDeleted: true };
    job = await finishDeletionIfReady(job, input.now, deletionRepository, meRepository);
    await deletionRepository.saveJob({ job });
    return toDeleteAccountFlowOutput(job);
  } catch (error) {
    await deletionRepository.saveJob({
      job: { ...job, status: MAP_DELETION_STATUS_BY_NAME.FAILED, deletionStarted: true },
    });
    throw error;
  }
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
  job: AccountDeletionJobRecord,
  meRepository: MeRepository,
  pairRepository: PairRepository,
  spotRepository: SpotRepository,
  deletionRepository: AccountDeletionRepository,
  walkingDistanceRepository: WalkingDistanceRepository,
  weeklyResultRepository: WeeklyResultRepository,
  walkRepository: WalkRepository,
  now: string,
): Promise<void> {
  const userId = job.userId;
  await confirmLastWeekBeforeChange(
    userId,
    new Date(now),
    weeklyResultRepository,
    pairRepository,
    walkRepository,
    walkingDistanceRepository,
  );
  const user = await meRepository.findUser({ userId });
  const pair = await pairRepository.findPairByUser({ userId });
  const scopeId = user?.pairId ?? userId;
  const partnerId = pair ? (pair.userAId === userId ? pair.userBId : pair.userAId) : null;
  const listSpots = await spotRepository.listSpotsByScope({ scopeId });
  const partnerJob = partnerId ? await deletionRepository.findJobByUser({ userId: partnerId }) : null;
  const partnerDeleted = partnerId ? await deletionRepository.findDeletedAccount({ userId: partnerId }) : null;
  const partnerLeaving = partnerJob?.deletionStarted === true || partnerDeleted != null;

  const listIssuedKeys = await deletionRepository.listPhotoKeysByUser({ userId });
  for (const s3Key of listIssuedKeys) {
    await deletionRepository.savePhotoKeyBlock({ s3Key, deletionId: job.deletionId });
  }

  for (const spot of listSpots) {
    if (spot.createdByUserId === userId) {
      const listOwnKeys: string[] = [];
      const listPartnerKeys: string[] = [];
      for (const s3Key of spot.listPhotoS3Keys) {
        if (await isOwnedPhotoKey(s3Key, userId, spot.createdByUserId, deletionRepository)) {
          listOwnKeys.push(s3Key);
        } else {
          listPartnerKeys.push(s3Key);
        }
      }
      for (const s3Key of listOwnKeys) {
        await deletionRepository.savePhotoKeyBlock({ s3Key, deletionId: job.deletionId });
      }
      if (partnerId && !partnerLeaving && listPartnerKeys.length > 0) {
        await handOverPartnerMedia(spot, partnerId, listPartnerKeys, spotRepository, scopeId);
      }
      await spotRepository.deleteSpotByScope({ scopeId, spotId: spot.spotId });
      continue;
    }
    const current = await spotRepository.findSpotByScope({ scopeId, spotId: spot.spotId });
    if (!current) continue;
    const listKeptKeys: string[] = [];
    for (const s3Key of current.listPhotoS3Keys) {
      if (!(await isOwnedPhotoKey(s3Key, userId, current.createdByUserId, deletionRepository))) {
        listKeptKeys.push(s3Key);
      }
    }
    if (listKeptKeys.length !== current.listPhotoS3Keys.length) {
      await spotRepository.updateSpotByScope({
        scopeId,
        spotId: current.spotId,
        patch: { listPhotoS3Keys: listKeptKeys },
      });
    }
  }

  await meRepository.deleteAllWeightLogs({ userId });
  await meRepository.deleteAllWalkSessions({ userId });
  await walkingDistanceRepository.deleteAllWalkingDistances({ userId });
  await weeklyResultRepository.deleteResultsByUser({ userId });
  await weeklyResultRepository.closeMembership({ userId, unpairedAt: new Date().toISOString() });
  await meRepository.resetTravelChallenges({ userId });
  if (pair) {
    if (pair.inviteCode && (pair.userAId === userId || pair.userBId === userId)) {
      await pairRepository.savePair({ pair: { ...pair, inviteCode: null, expiresAt: null } });
    }
    if (partnerId) {
      await pairRepository.updateUserPairId({ userId: partnerId, pairId: null });
      await spotRepository.updateUserPairId({ userId: partnerId, pairId: null });
      await spotRepository.moveSpotsToScope({ fromScopeId: scopeId, toScopeId: partnerId });
    }
    await pairRepository.deletePair({ pairId: pair.pairId });
  }
}

async function isOwnedPhotoKey(
  s3Key: string,
  userId: string,
  createdByUserId: string,
  deletionRepository: AccountDeletionRepository,
): Promise<boolean> {
  const ownerId = await deletionRepository.findPhotoKeyOwner({ s3Key });
  if (ownerId) return ownerId === userId;
  return createdByUserId === userId;
}

async function handOverPartnerMedia(
  spot: { spotId: string; lat: number; lng: number; name: string; createdAt: string },
  partnerId: string,
  listPartnerKeys: string[],
  spotRepository: SpotRepository,
  scopeId: string,
): Promise<void> {
  const listCurrent = await spotRepository.listSpotsByScope({ scopeId });
  const remaining = listCurrent.find((item) =>
    item.createdByUserId === partnerId && item.lat === spot.lat && item.lng === spot.lng,
  );
  if (remaining) {
    const setKeys = new Set([...remaining.listPhotoS3Keys, ...listPartnerKeys]);
    await spotRepository.updateSpotByScope({
      scopeId,
      spotId: remaining.spotId,
      patch: { listPhotoS3Keys: [...setKeys] },
    });
    return;
  }
  await spotRepository.saveSpot({
    scopeId,
    spot: {
      spotId: `spot_handover_${spot.spotId}`,
      pairId: scopeId,
      createdByUserId: partnerId,
      name: spot.name,
      lat: spot.lat,
      lng: spot.lng,
      memo: null,
      walkId: null,
      createdAt: spot.createdAt,
      listPhotoS3Keys: listPartnerKeys,
    },
  });
}

async function finishDeletionIfReady(
  job: AccountDeletionJobRecord,
  now: string,
  deletionRepository: AccountDeletionRepository,
  meRepository: MeRepository,
): Promise<AccountDeletionJobRecord> {
  if (job.dataDeleted !== true) return job;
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
