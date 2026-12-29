import { MAP_PAIR_STATUS_BY_NAME } from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { PairRepository } from "../../../repositories/pairRepository";
import { calculateBodyStage } from "../../home/logic/bodyStageLogic";
import { latestWeight } from "../../home/logic/periodDiffLogic";
import { toGetPairFlowOutput, toPartnerProfileOutput, type GetPairFlowInput, type GetPairFlowOutput } from "../models";

export async function runGetPairFlow(
  input: GetPairFlowInput,
  repository: PairRepository,
): Promise<GetPairFlowOutput> {
  // 1. 認証済みのユーザーIDがあるかを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  const userId = input.userId;

  // 2. 本人が参加しているペア情報を取得する（未連携なら none を返す）
  const pair = await repository.findPairByUser({ userId });
  if (!pair) {
    return toGetPairFlowOutput({
      pairStatus: MAP_PAIR_STATUS_BY_NAME.NONE,
      pairId: null,
      createdAt: null,
      partner: null,
    });
  }

  // 3. 相手待ち（招待コード発行済み）なら invited を返す
  if (pair.userBId === null) {
    return toGetPairFlowOutput({
      pairStatus: MAP_PAIR_STATUS_BY_NAME.INVITED,
      pairId: pair.pairId,
      createdAt: pair.createdAt,
      partner: null,
    });
  }

  // 4. パートナーのプロフィールと体重記録を取得し、体型ステージだけを求める
  const partnerUserId = pair.userAId === userId ? pair.userBId : pair.userAId;
  const [partner, listPartnerWeights] = await Promise.all([
    repository.findUser({ userId: partnerUserId }),
    repository.listWeightLogs({ userId: partnerUserId }),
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

  // 5. 連携済みのペア情報を返す（生体重・BMI・身長は含めない）
  return toGetPairFlowOutput({
    pairStatus: MAP_PAIR_STATUS_BY_NAME.PAIRED,
    pairId: pair.pairId,
    createdAt: pair.createdAt,
    partner: partnerProfile,
  });
}
