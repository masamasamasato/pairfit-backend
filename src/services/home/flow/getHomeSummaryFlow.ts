import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { HomeRepository } from "../../../repositories/homeRepository";
import type { WalkingDistanceRepository } from "../../../repositories/walkingDistanceRepository";
import { sharedWalkingDistanceRepository } from "../../../repositories/inMemoryWalkingDistanceRepository";
import { assertAccountReadable } from "../../account/accountAccess";
import { ServiceError } from "../../../errors/errorDefinitions";
import { calculateBodyStage } from "../logic/bodyStageLogic";
import {
  buildDistanceSeries,
  buildWeightSeries,
  calcPeriodDistance,
  distanceLead,
  latestWeight,
  resolvePeriodRange,
  calcWeightChange,
  weightLead,
} from "../logic/periodDiffLogic";
import { buildTravelProgress } from "../logic/travelProgressLogic";
import {
  toGetHomeSummaryFlowOutput,
  toHomeMember,
  type GetHomeSummaryFlowInput,
  type GetHomeSummaryFlowOutput,
  type HomeMember,
} from "../models";
import { DEFAULT_PERIOD, MAP_PERIOD_BY_NAME } from "../../../constants";

export async function getHomeSummaryFlow(
  repository: HomeRepository,
  homeInput: GetHomeSummaryFlowInput,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
  walkingDistanceRepository: WalkingDistanceRepository = sharedWalkingDistanceRepository,
): Promise<GetHomeSummaryFlowOutput> {
  // 1. 認証情報と期間を検証する。期間の省略時は week
  const { userId, today } = homeInput;
  if (typeof userId !== "string" || userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  await assertAccountReadable(userId, deletionRepository, new Date().toISOString());
  const period = homeInput.period ?? DEFAULT_PERIOD;
  if (period !== MAP_PERIOD_BY_NAME.WEEK && period !== MAP_PERIOD_BY_NAME.MONTH && period !== MAP_PERIOD_BY_NAME.START) {
    throw new ServiceError("INVALID_PERIOD");
  }

  // 2. 自分のプロフィールを取得する。登録がなければここで終了する
  const me = await repository.findUser({ userId });
  if (!me) throw new ServiceError("PROFILE_NOT_FOUND");

  // 3. パートナーを取得する。未連携ならパートナー分は返さない
  const partner = await repository.findPartner({ userId });

  // 4. 自分とパートナーの体重記録・散歩記録を取得する
  const listMeWeightLogs = await repository.listWeightLogs({ userId: me.userId });
  const listMeWalkSessions = await repository.listWalkSessions({ userId: me.userId });
  const listPartnerWeightLogs = partner ? await repository.listWeightLogs({ userId: partner.userId }) : null;
  const listPartnerWalkSessions = partner ? await repository.listWalkSessions({ userId: partner.userId }) : null;
  const listMeWalkingDistances = await walkingDistanceRepository.listWalkingDistances({ userId: me.userId });
  const listPartnerWalkingDistances = partner
    ? await walkingDistanceRepository.listWalkingDistances({ userId: partner.userId })
    : null;

  // 5. 期間（先週比・先月比・スタート比）の開始日と終了日を決める
  const range = resolvePeriodRange({
    period,
    today,
    listFirstDates: [listMeWeightLogs[0]?.recordedDate ?? null, listPartnerWeightLogs?.[0]?.recordedDate ?? null],
  });

  // 6. 自分の体型ステージ（1〜10）、体重変化、散歩距離を求める
  const meMember: HomeMember = toHomeMember({
    user: me,
    bodyStage: calculateBodyStage({
      currentWeightKg: latestWeight({ listWeightLogs: listMeWeightLogs }),
      heightCm: me.heightCm,
      targetWeightKg: me.targetWeightKg,
    }),
    weightChangeKg: calcWeightChange({ listWeightLogs: listMeWeightLogs, range }),
    distanceKm: calcPeriodDistance({
      listWalkSessions: listMeWalkSessions,
      listWalkingDistances: listMeWalkingDistances,
      range,
    }),
  });

  // 7. パートナーがいれば、同じ情報を求める
  const partnerMember: HomeMember | null = partner
    ? toHomeMember({
        user: partner,
        bodyStage: calculateBodyStage({
          currentWeightKg: latestWeight({ listWeightLogs: listPartnerWeightLogs ?? [] }),
          heightCm: partner.heightCm,
          targetWeightKg: partner.targetWeightKg,
        }),
        weightChangeKg: calcWeightChange({ listWeightLogs: listPartnerWeightLogs ?? [], range }),
        distanceKm: calcPeriodDistance({
          listWalkSessions: listPartnerWalkSessions ?? [],
          listWalkingDistances: listPartnerWalkingDistances ?? [],
          range,
        }),
      })
    : null;

  // 8. 体重変化と距離のリード差を求める
  const weightRank = weightLead({ meChange: meMember.weightChangeKg, partnerChange: partnerMember?.weightChangeKg ?? null });
  const distanceRank = distanceLead({ meKm: meMember.distanceKm, partnerKm: partnerMember?.distanceKm ?? null });

  // 9. グラフ用の系列（体重変化の差分、距離の累計）を作る
  const listWeightSeries = buildWeightSeries({ listMeWeightLogs, listPartnerWeightLogs, range });
  const listDistanceSeries = buildDistanceSeries({
    listMeWalkSessions,
    listPartnerWalkSessions,
    listMeWalkingDistances,
    listPartnerWalkingDistances,
    range,
  });

  // 10. ホームのミニマップに表示中の旅チャレンジ概要を作る
  const challenge = me.pairId != null
    ? await repository.findDisplayedChallenge({ pairId: me.pairId })
    : null;
  const travelChallenge = buildTravelProgress({ challenge, listMeWalkSessions, listPartnerWalkSessions });

  // 11. ホーム用のデータを返す。生体重・BMI は含めない
  return toGetHomeSummaryFlowOutput({
    period,
    range,
    me: meMember,
    partner: partnerMember,
    weightRank,
    distanceRank,
    listWeightSeries,
    listDistanceSeries,
    travelChallenge,
  });
}
