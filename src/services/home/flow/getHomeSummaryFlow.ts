import type { HomeRepository } from "../../../repositories/homeRepository";
import { ServiceError } from "../../../errors/errorDefinitions";
import { calculateBodyStage } from "../logic/bodyStageLogic";
import {
  buildDistanceSeries,
  buildWeightSeries,
  distanceInPeriodKm,
  distanceLead,
  latestWeight,
  resolvePeriodRange,
  weightChangeInPeriod,
  weightLead,
} from "../logic/periodDiffLogic";
import { buildHomeTravelChallenge } from "../logic/travelProgressLogic";
import {
  toGetHomeSummaryFlowOutput,
  toHomeMember,
  type GetHomeSummaryFlowInput,
  type GetHomeSummaryFlowOutput,
  type HomeMember,
} from "../models";

export async function getHomeSummaryFlow(
  repository: HomeRepository,
  input: GetHomeSummaryFlowInput,
): Promise<GetHomeSummaryFlowOutput> {
  // 1. 認証情報と期間を検証する。期間の省略時は week
  const { userId, today } = input;
  if (typeof userId !== "string" || userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  const period = input.period ?? "week";
  if (period !== "week" && period !== "month" && period !== "start") {
    throw new ServiceError("INVALID_PERIOD");
  }

  // 2. 自分のプロフィールを取得する。登録がなければここで終了する
  const me = await repository.findUser({ userId });
  if (!me) throw new ServiceError("PROFILE_NOT_FOUND");

  // 3. パートナーを取得する。未連携ならパートナー分は返さない
  const partner = await repository.findPartner({ userId });

  // 4. 自分とパートナーの体重記録・散歩記録を取得する
  const meWeights = await repository.listWeightLogs({ userId: me.userId });
  const meWalks = await repository.listWalkSessions({ userId: me.userId });
  const partnerWeights = partner ? await repository.listWeightLogs({ userId: partner.userId }) : null;
  const partnerWalks = partner ? await repository.listWalkSessions({ userId: partner.userId }) : null;

  // 5. 期間（先週比・先月比・スタート比）の開始日と終了日を決める
  const range = resolvePeriodRange({
    period,
    today,
    firstRecordDates: [meWeights[0]?.recordedDate ?? null, partnerWeights?.[0]?.recordedDate ?? null],
  });

  // 6. 自分の体型ステージ（1〜10）、体重変化、散歩距離を求める
  const myData: HomeMember = toHomeMember({
    user: me,
    bodyStage: calculateBodyStage({
      currentWeightKg: latestWeight({ logs: meWeights }),
      heightCm: me.heightCm,
      targetWeightKg: me.targetWeightKg,
    }),
    weightChangeKg: weightChangeInPeriod({ logs: meWeights, range }),
    distanceKm: distanceInPeriodKm({ walks: meWalks, range }),
  });

  // 7. パートナーがいれば、同じ情報を求める
  const partnerData: HomeMember | null = partner
    ? toHomeMember({
        user: partner,
        bodyStage: calculateBodyStage({
          currentWeightKg: latestWeight({ logs: partnerWeights ?? [] }),
          heightCm: partner.heightCm,
          targetWeightKg: partner.targetWeightKg,
        }),
        weightChangeKg: weightChangeInPeriod({ logs: partnerWeights ?? [], range }),
        distanceKm: distanceInPeriodKm({ walks: partnerWalks ?? [], range }),
      })
    : null;

  // 8. 体重変化と距離のリード差を求める
  const weight = weightLead({ meChange: myData.weightChangeKg, partnerChange: partnerData?.weightChangeKg ?? null });
  const distance = distanceLead({ meKm: myData.distanceKm, partnerKm: partnerData?.distanceKm ?? null });

  // 9. グラフ用の系列（体重変化の差分、距離の累計）を作る
  const weightSeries = buildWeightSeries({ meLogs: meWeights, partnerLogs: partnerWeights, range });
  const distanceSeries = buildDistanceSeries({ meWalks, partnerWalks, range });

  // 10. ホームのミニマップに表示中の旅チャレンジ概要を作る
  const challenge = me.pairId != null
    ? await repository.findDisplayedTravelChallenge({ pairId: me.pairId })
    : null;
  const travelChallenge = buildHomeTravelChallenge({ challenge, meWalks, partnerWalks });

  // 11. ホーム用のデータを返す。生体重・BMI は含めない
  return toGetHomeSummaryFlowOutput({
    period,
    range,
    me: myData,
    partner: partnerData,
    weight,
    distance,
    weightSeries,
    distanceSeries,
    travelChallenge,
  });
}
