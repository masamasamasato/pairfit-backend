// GET /v1/home/summary の処理フロー。
// 人間はこのファイルを上から下へ読むだけで、この API が何をして何を返すかを把握する。
// 計算の詳細は logic/、データの取得方法は repositories/ に置き、ここには書かない。
import type { components } from "../../../generated/api-types";
import type { HomeRepository, UserRecord } from "../../../repositories/homeRepository";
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
  type Period,
} from "../logic/periodDiffLogic";
import { buildHomeTravelChallenge } from "../logic/travelProgressLogic";

type HomeSummary = components["schemas"]["HomeSummary"];
type HomeMember = components["schemas"]["HomeMember"];

export class UserNotFoundError extends Error {
  constructor() {
    super("ユーザーが見つかりません");
  }
}

export async function getHomeSummaryFlow(
  repository: HomeRepository,
  userId: string,
  period: Period,
  today: string,
): Promise<HomeSummary> {
  // 1. 自分のプロフィールを取得する。登録がなければここで終了する
  const me = await repository.findUser(userId);
  if (!me) throw new UserNotFoundError();

  // 2. パートナーを取得する。未連携なら以降のパートナー分は null になる
  const partner = await repository.findPartner(userId);

  // 3. 自分とパートナーの体重記録・散歩記録を取得する
  const meWeights = await repository.listWeightLogs(me.userId);
  const meWalks = await repository.listWalkSessions(me.userId);
  const partnerWeights = partner ? await repository.listWeightLogs(partner.userId) : null;
  const partnerWalks = partner ? await repository.listWalkSessions(partner.userId) : null;

  // 4. 期間（先週比・先月比・スタート比）の開始日と終了日を決める
  const firstDates = [
    meWeights[0]?.recordedDate ?? null,
    partnerWeights?.[0]?.recordedDate ?? null,
  ];
  const range = resolvePeriodRange(period, today, firstDates);

  // 5. それぞれの体型ステージ（1〜10）を求める。生体重・BMI はここでは返さない
  const meStage = calculateBodyStage({
    currentWeightKg: latestWeight(meWeights),
    heightCm: me.heightCm,
    targetWeightKg: me.targetWeightKg,
  });
  const partnerStage = partner
    ? calculateBodyStage({
        currentWeightKg: latestWeight(partnerWeights ?? []),
        heightCm: partner.heightCm,
        targetWeightKg: partner.targetWeightKg,
      })
    : null;

  // 6. 期間開始時点からの体重変化と、期間内の実測散歩距離を求める
  const meWeightChange = weightChangeInPeriod(meWeights, range);
  const partnerWeightChange = partnerWeights ? weightChangeInPeriod(partnerWeights, range) : null;
  const meDistance = distanceInPeriodKm(meWalks, range);
  const partnerDistance = partnerWalks ? distanceInPeriodKm(partnerWalks, range) : null;

  // 7. 体重変化と距離のリード差を求める
  const lead: HomeSummary["lead"] = {};
  const weight = weightLead(meWeightChange, partnerWeightChange);
  const distance = distanceLead(meDistance, partnerDistance);
  if (weight) lead.weight = weight;
  if (distance) lead.distance = distance;

  // 8. グラフ用の系列（体重変化の差分、距離の累計）を作る
  const weightSeries = buildWeightSeries(meWeights, partnerWeights, range);
  const distanceSeries = buildDistanceSeries(meWalks, partnerWalks, range);

  // 9. ホームのミニマップに表示中の旅チャレンジ概要を作る
  const challenge =
    me.pairId != null ? await repository.findDisplayedTravelChallenge(me.pairId) : null;
  const travelChallenge = buildHomeTravelChallenge(challenge, meWalks, partnerWalks);

  // 10. ホーム用のレスポンスを返す。体型ステージと差分だけで、生体重・BMI は含めない
  return {
    period,
    period_start_date: range.startDate,
    period_end_date: range.endDate,
    me: toHomeMember(me, meStage, meWeightChange, meDistance),
    partner:
      partner && partnerStage != null
        ? toHomeMember(partner, partnerStage, partnerWeightChange, partnerDistance ?? 0)
        : null,
    lead,
    weight_series: weightSeries,
    distance_series: distanceSeries,
    travel_challenge: travelChallenge,
  };
}

/** ホームの1人分の比較情報にする。生体重・BMI は入れない */
function toHomeMember(
  user: UserRecord,
  bodyStage: number,
  weightChangeKg: number | null,
  distanceKm: number,
): HomeMember {
  const member: HomeMember = {
    user_id: user.userId,
    body_stage: bodyStage,
    weight_change_kg: weightChangeKg,
    distance_km: distanceKm,
  };
  if (user.name != null) member.name = user.name;
  if (user.gender != null) member.gender = user.gender;
  if (user.colorCode != null) member.color_code = user.colorCode;
  return member;
}
