import { MAX_INVITE_CODE_ATTEMPTS } from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { PairRepository } from "../../../repositories/pairRepository";
import { assertAccountWritable } from "../../account/accountAccess";
import { calcInviteExpiresAt, isInviteActive } from "../logic/pairLogic";
import { toCreatePairInviteFlowOutput, type CreatePairInviteFlowInput, type CreatePairInviteFlowOutput } from "../models";

export async function runCreatePairInviteFlow(
  input: CreatePairInviteFlowInput,
  repository: PairRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
): Promise<CreatePairInviteFlowOutput> {
  // 1. 認証済みのユーザーIDがあるかを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  const userId = input.userId;
  await assertAccountWritable(userId, deletionRepository, input.now.toISOString());
  const nowMs = input.now.getTime();

  // 2. すでに連携済みならエラー、有効な未使用コードがあれば再利用して返す
  const existingPair = await repository.findPairByUser({ userId });
  if (existingPair) {
    if (existingPair.userBId !== null) {
      throw new ServiceError("ALREADY_PAIRED");
    }
    if (isInviteActive({ pair: existingPair, nowMs }) && existingPair.inviteCode && existingPair.expiresAt) {
      return toCreatePairInviteFlowOutput({
        inviteCode: existingPair.inviteCode,
        pairId: existingPair.pairId,
        expiresAt: existingPair.expiresAt,
      });
    }
    await repository.deletePair({ pairId: existingPair.pairId });
  }

  // 3. 有効な招待と重複しないコードを生成して保存する
  for (let attempt = 0; attempt < MAX_INVITE_CODE_ATTEMPTS; attempt += 1) {
    const inviteCode = input.inviteCodeFactory();
    let existingInvite = await repository.findPairByInviteCode({ inviteCode });
    let isDuplicate = false;
    while (existingInvite) {
      if (isInviteActive({ pair: existingInvite, nowMs })) {
        isDuplicate = true;
        break;
      }
      // 期限切れの招待からコードを外し、新しい招待で参加できるようにする
      await repository.savePair({ pair: { ...existingInvite, inviteCode: null, expiresAt: null } });
      existingInvite = await repository.findPairByInviteCode({ inviteCode });
    }
    if (isDuplicate) continue;

    const pairId = input.pairIdFactory();
    const expiresAt = calcInviteExpiresAt({ nowMs });
    await repository.savePair({
      pair: {
        pairId,
        userAId: userId,
        userBId: null,
        inviteCode,
        expiresAt,
        createdAt: input.now.toISOString(),
      },
    });

    // 4. 発行した招待コードを返す
    return toCreatePairInviteFlowOutput({ inviteCode, pairId, expiresAt });
  }
  throw new ServiceError("CONFLICT");
}
