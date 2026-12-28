// GET /v1/home/summary の処理フロー。
// 人間はこのファイルを上から下へ読むだけで、この API が何をして何を返すかを把握する。
// 計算の詳細は logic/、データの取得方法は repositories/ に置き、ここには書かない。
import type { HomeRepository } from "../../../repositories/homeRepository";
import { NotFoundError, UnauthorizedError, ValidationError } from "../../errors";
import { calculateBodyStage } from "../logic/bodyStageLogic";
import type { Period } from "../logic/models";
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
import type {
  GetHomeSummaryFlowInput,
  GetHomeSummaryFlowOutput,
  ToHomeMemberInput,
  ToHomeMemberOutput,
} from "../models";

function isPeriod(value: unknown): value is Period {
  return value === "week" || value === "month" || value === "start";
}

export async function getHomeSummaryFlow(
  repository: HomeRepository,
  input: GetHomeSummaryFlowInput,
): Promise<GetHomeSummaryFlowOutput> {
  // 1. 認証情報と期間を検証する。期間の省略時は week
  const { userId, today } = input;
  if (typeof userId !== "string" || userId.length === 0) {
    throw new UnauthorizedError();
  }
  const period = input.period ?? "week";
  if (!isPeriod(period)) {
    throw new ValidationError("period は week、month、start のいずれかを指定してください。");
  }

  // 2. 自分のプロフィールを取得する。登録がなければここで終了する
  const me = await repository.findUser({ userId });
  if (!me) throw new NotFoundError("ユーザーが見つかりません。", "PROFILE_NOT_FOUND");

  // 3. パートナーを取得する。未連携なら以降のパートナー分は null になる
  const partner = await repository.findPartner({ userId });

  // 4. 自分とパートナーの体重記録・散歩記録を取得する
  const meWeights = await repository.listWeightLogs({ userId: me.userId });
  const meWalks = await repository.listWalkSessions({ userId: me.userId });
  const partnerWeights = partner ? await repository.listWeightLogs({ userId: partner.userId }) : null;
  const partnerWalks = partner ? await repository.listWalkSessions({ userId: partner.userId }) : null;

  // 5. 期間（先週比・先月比・スタート比）の開始日と終了日を決める
  const firstRecordDates = [
    meWeights[0]?.recordedDate ?? null,
    partnerWeights?.[0]?.recordedDate ?? null,
  ];
  const range = resolvePeriodRange({ period, today, firstRecordDates });

  // 6. それぞれの体型ステージ（1〜10）を求める。生体重・BMI はここでは返さない
  const meStage = calculateBodyStage({
    currentWeightKg: latestWeight({ logs: meWeights }),
    heightCm: me.heightCm,
    targetWeightKg: me.targetWeightKg,
  });
  const partnerStage = partner
    ? calculateBodyStage({
        currentWeightKg: latestWeight({ logs: partnerWeights ?? [] }),
        heightCm: partner.heightCm,
        targetWeightKg: partner.targetWeightKg,
      })
    : null;

  // 7. 期間開始時点からの体重変化と、期間内の実測散歩距離を求める
  const meWeightChange = weightChangeInPeriod({ logs: meWeights, range });
  const partnerWeightChange = partnerWeights
    ? weightChangeInPeriod({ logs: partnerWeights, range })
    : null;
  const meDistance = distanceInPeriodKm({ walks: meWalks, range });
  const partnerDistance = partnerWalks
    ? distanceInPeriodKm({ walks: partnerWalks, range })
    : null;

  // 8. 体重変化と距離のリード差を求める
  const lead: GetHomeSummaryFlowOutput["lead"] = {};
  const weight = weightLead({ meChange: meWeightChange, partnerChange: partnerWeightChange });
  const distance = distanceLead({ meKm: meDistance, partnerKm: partnerDistance });
  if (weight) lead.weight = weight;
  if (distance) lead.distance = distance;

  // 9. グラフ用の系列（体重変化の差分、距離の累計）を作る
  const weightSeries = buildWeightSeries({ meLogs: meWeights, partnerLogs: partnerWeights, range });
  const distanceSeries = buildDistanceSeries({ meWalks, partnerWalks, range });

  // 10. ホームのミニマップに表示中の旅チャレンジ概要を作る
  const challenge =
    me.pairId != null
      ? await repository.findDisplayedTravelChallenge({ pairId: me.pairId })
      : null;
  const travelChallenge = buildHomeTravelChallenge({ challenge, meWalks, partnerWalks });

  // 11. ホーム用のデータを返す。体型ステージと差分だけで、生体重・BMI は含めない
  return {
    period,
    periodStartDate: range.startDate,
    periodEndDate: range.endDate,
    me: toHomeMember({
      user: me,
      bodyStage: meStage,
      weightChangeKg: meWeightChange,
      distanceKm: meDistance,
    }),
    partner:
      partner && partnerStage != null
        ? toHomeMember({
            user: partner,
            bodyStage: partnerStage,
            weightChangeKg: partnerWeightChange,
            distanceKm: partnerDistance ?? 0,
          })
        : null,
    lead,
    weightSeries,
    distanceSeries,
    travelChallenge,
  };
}

/** ホームの1人分の比較情報にする。生体重・BMI は入れない */
function toHomeMember(input: ToHomeMemberInput): ToHomeMemberOutput {
  const { user, bodyStage, weightChangeKg, distanceKm } = input;
  const member: ToHomeMemberOutput = {
    userId: user.userId,
    bodyStage,
    weightChangeKg,
    distanceKm,
  };
  if (user.name != null) member.name = user.name;
  if (user.gender != null) member.gender = user.gender;
  if (user.colorCode != null) member.colorCode = user.colorCode;
  return member;
}
