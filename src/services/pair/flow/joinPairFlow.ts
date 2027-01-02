import { MAP_PAIR_STATUS_BY_NAME } from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { PairRepository } from "../../../repositories/pairRepository";
import type { WeeklyResultRepository } from "../../../repositories/weeklyResultRepository";
import { sharedWeeklyResultRepository } from "../../../repositories/inMemoryWeeklyResultRepository";
import type { WalkRepository } from "../../../repositories/walkRepository";
import type { WalkingDistanceRepository } from "../../../repositories/walkingDistanceRepository";
import { sharedWalkRepository } from "../../../repositories/inMemoryWalkRepository";
import { sharedWalkingDistanceRepository } from "../../../repositories/inMemoryWalkingDistanceRepository";
import { assertAccountWritable } from "../../account/accountAccess";
import { confirmLastWeekBeforeChange } from "../../home/flow/confirmWeeklyResultFlow";
import { calculateBodyStage } from "../../home/logic/bodyStageLogic";
import { latestWeight } from "../../home/logic/periodDiffLogic";
import { isProfileRegistered } from "../../me/logic/meLogic";
import { isInviteActive, isValidInviteCode } from "../logic/pairLogic";
import { toJoinPairFlowOutput, toPartnerProfileOutput, type JoinPairFlowInput, type JoinPairFlowOutput } from "../models";

export async function runJoinPairFlow(
  input: JoinPairFlowInput,
  repository: PairRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
  weeklyResultRepository: WeeklyResultRepository = sharedWeeklyResultRepository,
  walkRepository: WalkRepository = sharedWalkRepository,
  walkingDistanceRepository: WalkingDistanceRepository = sharedWalkingDistanceRepository,
): Promise<JoinPairFlowOutput> {
  // 1. 認証済みのユーザーIDと招待コードの形式を検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  await assertAccountWritable(input.userId, deletionRepository, input.now.toISOString());
  if (!input.isValidBody || !isValidInviteCode({ inviteCode: input.inviteCode })) {
    throw new ServiceError("INVALID_INVITE_CODE");
  }
  const userId = input.userId;
  const inviteCode = (input.inviteCode as string).trim();
  const nowMs = input.now.getTime();

  // 2. 本人のプロフィールが登録済みで、別の相手と連携済みでないかを検証する
  const me = await repository.findUser({ userId });
  if (!me || !isProfileRegistered({ user: me })) {
    throw new ServiceError("PROFILE_NOT_FOUND");
  }
  const myPair = await repository.findPairByUser({ userId });
  if (myPair && myPair.userBId !== null) {
    throw new ServiceError("ALREADY_PAIRED");
  }

  // 3. 招待コードに一致するペアを取得し、有効期限と発行者を検証する
  const targetPair = await repository.findPairByInviteCode({ inviteCode });
  if (!targetPair) {
    throw new ServiceError("INVITE_CODE_NOT_FOUND");
  }
  if (targetPair.userAId === userId || !isInviteActive({ pair: targetPair, nowMs })) {
    throw new ServiceError("INVALID_INVITE_CODE");
  }

  // 4. 連携の前に、確定できる先週の結果を保存する
  await confirmLastWeekBeforeChange(
    userId,
    input.now,
    weeklyResultRepository,
    repository,
    walkRepository,
    walkingDistanceRepository,
  );

  // 5. 自分が発行していた未使用の招待があれば削除し、対象ペアへ参加する
  if (myPair && myPair.pairId !== targetPair.pairId) {
    await repository.deletePair({ pairId: myPair.pairId });
  }
  const linkedPair = await repository.savePair({
    pair: {
      ...targetPair,
      userBId: userId,
      createdAt: input.now.toISOString(),
    },
  });
  await Promise.all([
    repository.updateUserPairId({ userId: linkedPair.userAId, pairId: linkedPair.pairId }),
    repository.updateUserPairId({ userId, pairId: linkedPair.pairId }),
  ]);
  await weeklyResultRepository.saveMembership({
    membership: {
      userAId: linkedPair.userAId,
      userBId: userId,
      pairedAt: input.now.toISOString(),
      unpairedAt: null,
    },
  });

  // 6. パートナーの公開プロフィールを組み立てて返す（生体重・BMI・身長は含めない）
  const [partner, listPartnerWeights] = await Promise.all([
    repository.findUser({ userId: linkedPair.userAId }),
    repository.listWeightLogs({ userId: linkedPair.userAId }),
  ]);
  const partnerProfile = partner
    ? toPartnerProfileOutput({
        partner,
        bodyStage: calculateBodyStage({
          currentWeightKg: latestWeight({ listWeightLogs: listPartnerWeights }),
          heightCm: partner.heightCm,
          targetWeightKg: partner.targetWeightKg,
        }),
      })
    : null;

  return toJoinPairFlowOutput({
    pairStatus: MAP_PAIR_STATUS_BY_NAME.PAIRED,
    pairId: linkedPair.pairId,
    createdAt: linkedPair.createdAt,
    partner: partnerProfile,
  });
}
