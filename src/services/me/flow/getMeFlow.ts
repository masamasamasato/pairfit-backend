import { ServiceError } from "../../../errors/errorDefinitions";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { MeRepository } from "../../../repositories/meRepository";
import { assertAccountReadable } from "../../account/accountAccess";
import { calculateBodyStage } from "../../home/logic/bodyStageLogic";
import { latestWeight } from "../../home/logic/periodDiffLogic";
import { calculateBmi, isProfileRegistered, resolvePairStatus } from "../logic/meLogic";
import { toGetMeFlowOutput, type GetMeFlowInput, type GetMeFlowOutput } from "../models";

export async function runGetMeFlow(
  input: GetMeFlowInput,
  repository: MeRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
): Promise<GetMeFlowOutput> {
  // 1. 認証済みのユーザーIDがあるかを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  await assertAccountReadable(input.userId, deletionRepository, new Date().toISOString());
  const userId = input.userId;

  // 2. 本人のプロフィールを取得する（未登録なら 404）
  const user = await repository.findUser({ userId });
  if (!user) throw new ServiceError("PROFILE_NOT_FOUND");

  // 3. ペア情報と体重記録を取得する
  const [pair, listWeightLogs] = await Promise.all([
    repository.findPairByUser({ userId }),
    repository.listWeightLogs({ userId }),
  ]);

  // 4. 最新の体重・BMI・体型ステージ・ペア状態を求める
  const currentWeightKg = latestWeight({ listWeightLogs });
  const bmi = calculateBmi({ currentWeightKg, heightCm: user.heightCm });
  const bodyStage = calculateBodyStage({
    currentWeightKg,
    heightCm: user.heightCm,
    targetWeightKg: user.targetWeightKg,
  });
  const pairStatus = resolvePairStatus({ user, pair });
  const profileRegistered = isProfileRegistered({ user });

  // 5. 本人向けのプロフィールを返す（体重・BMI を含む）
  return toGetMeFlowOutput({
    user,
    profileRegistered,
    currentWeightKg,
    bmi,
    bodyStage,
    pairStatus,
  });
}
