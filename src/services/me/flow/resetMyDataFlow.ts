import { ServiceError } from "../../../errors/errorDefinitions";
import type { MeRepository } from "../../../repositories/meRepository";
import { toResetMyDataFlowOutput, type ResetMyDataFlowInput, type ResetMyDataFlowOutput } from "../models";

export async function runResetMyDataFlow(
  input: ResetMyDataFlowInput,
  repository: MeRepository,
): Promise<ResetMyDataFlowOutput> {
  // 1. 認証済みのユーザーIDがあるかを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  const userId = input.userId;

  // 2. 本人のペアIDを確認する（プロフィールとペア連携は残す）
  const user = await repository.findUser({ userId });

  // 3. 自分の体重記録・散歩記録を削除し、旅チャレンジ進捗を0に戻す
  const [deletedWeightLogs, deletedWalkSessions, travelChallengesReset] = await Promise.all([
    repository.deleteAllWeightLogs({ userId }),
    repository.deleteAllWalkSessions({ userId }),
    repository.resetTravelChallenges({ userId, pairId: user?.pairId ?? null }),
  ]);

  // 4. リセット結果を返す
  return toResetMyDataFlowOutput({
    deletedWeightLogs,
    deletedWalkSessions,
    travelChallengesReset,
    resetAt: input.now,
  });
}
