import { ServiceError } from "../../../errors/errorDefinitions";
import type { PairRepository } from "../../../repositories/pairRepository";
import { calcInviteExpiresAt, isInviteActive } from "../logic/pairLogic";
import { toCreatePairInviteFlowOutput, type CreatePairInviteFlowInput, type CreatePairInviteFlowOutput } from "../models";

export async function runCreatePairInviteFlow(
  input: CreatePairInviteFlowInput,
  repository: PairRepository,
): Promise<CreatePairInviteFlowOutput> {
  // 1. 認証済みのユーザーIDがあるかを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  const userId = input.userId;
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

  // 3. 新しい招待コードと有効期限を発行して保存する
  const pairId = input.pairIdFactory();
  const inviteCode = input.inviteCodeFactory();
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
