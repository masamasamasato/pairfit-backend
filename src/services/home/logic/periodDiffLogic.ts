import type {
  BuildDistanceSeriesInput,
  BuildDistanceSeriesOutput,
  BuildWeightSeriesInput,
  BuildWeightSeriesOutput,
  DateRange,
  CalcPeriodDistanceInput,
  CalcPeriodDistanceOutput,
  DistanceLeadInput,
  DistanceLeadOutput,
  LatestWeightInput,
  LatestWeightOutput,
  ResolvePeriodRangeInput,
  ResolvePeriodRangeOutput,
  TodayInJstInput,
  TodayInJstOutput,
  CalcWeightChangeInput,
  CalcWeightChangeOutput,
  WeightLeadInput,
  WeightLeadOutput,
} from "./models";
import type { WalkSessionRecord, WalkingDistanceRecord, WeightLogRecord } from "../../../repositories/models";
import {
  DAYS_PER_WEEK,
  MONTH_START_SUFFIX,
  ISO_DATE_LENGTH,
  JST_OFFSET_MS,
  MAP_LEADER_BY_NAME,
  MAP_PERIOD_BY_NAME,
  METERS_PER_KM,
  ROUNDING_FACTOR,
  MAX_SERIES_DAYS,
  UTC_MIDNIGHT_SUFFIX,
  WEEK_START_DAY,
  YEAR_MONTH_LENGTH,
} from "../../../constants";

export function round1(rawNumber: number): number {
  return Math.round(rawNumber * ROUNDING_FACTOR) / ROUNDING_FACTOR;
}

function jstDate(date: Date): string {
  return new Date(date.getTime() + JST_OFFSET_MS).toISOString().slice(0, ISO_DATE_LENGTH);
}

/** 日本時間の今日（YYYY-MM-DD） */
export function todayInJst({ now = new Date() }: TodayInJstInput = {}): TodayInJstOutput {
  return jstDate(now);
}

function addDays(date: string, days: number): string {
  const shiftedDate = new Date(`${date}${UTC_MIDNIGHT_SUFFIX}`);
  shiftedDate.setUTCDate(shiftedDate.getUTCDate() + days);
  return shiftedDate.toISOString().slice(0, ISO_DATE_LENGTH);
}

function eachDate(range: DateRange): string[] {
  const listDates: string[] = [];
  for (let date = range.startDate; date <= range.endDate && listDates.length <= MAX_SERIES_DAYS; date = addDays(date, 1)) {
    listDates.push(date);
  }
  return listDates;
}

function walkDateJst(startedAt: string): string {
  const startedTime = new Date(startedAt);
  return Number.isNaN(startedTime.getTime()) ? startedAt.slice(0, ISO_DATE_LENGTH) : jstDate(startedTime);
}

/**
 * 期間の開始日と終了日を決める。終了日は今日。
 * - week: 今日を含む週の月曜日から
 * - month: 今月の1日から
 * - start: ふたりの最初の体重記録の日から（記録がなければ今日）
 */
export function resolvePeriodRange({ period, today, listFirstDates }: ResolvePeriodRangeInput): ResolvePeriodRangeOutput {
  if (period === "last_week") {
    const weekday = new Date(`${today}${UTC_MIDNIGHT_SUFFIX}`).getUTCDay();
    const thisMonday = addDays(today, -((weekday - WEEK_START_DAY + DAYS_PER_WEEK) % DAYS_PER_WEEK));
    return { startDate: addDays(thisMonday, -DAYS_PER_WEEK), endDate: addDays(thisMonday, -1) };
  }
  if (period === MAP_PERIOD_BY_NAME.WEEK) {
    const weekday = new Date(`${today}${UTC_MIDNIGHT_SUFFIX}`).getUTCDay(); // 0=日曜
    return { startDate: addDays(today, -((weekday - WEEK_START_DAY + DAYS_PER_WEEK) % DAYS_PER_WEEK)), endDate: today };
  }
  if (period === MAP_PERIOD_BY_NAME.MONTH) {
    return { startDate: `${today.slice(0, YEAR_MONTH_LENGTH)}${MONTH_START_SUFFIX}`, endDate: today };
  }
  const firstDate = listFirstDates.filter((date): date is string => date != null).sort()[0];
  if (firstDate && firstDate < today) return { startDate: firstDate, endDate: today };
  return { startDate: today, endDate: today };
}

function sortedWeights(listWeightLogs: WeightLogRecord[]): WeightLogRecord[] {
  return [...listWeightLogs].sort((earlierLog, laterLog) => earlierLog.recordedDate.localeCompare(laterLog.recordedDate));
}

function lastWeight(listWeightLogs: WeightLogRecord[], matchesDate: (date: string) => boolean = () => true): number | null {
  let latestKg: number | null = null;
  for (const log of sortedWeights(listWeightLogs)) {
    if (matchesDate(log.recordedDate)) latestKg = log.weightKg;
  }
  return latestKg;
}

/** 最新の体重記録。なければ null */
export function latestWeight({ listWeightLogs }: LatestWeightInput): LatestWeightOutput {
  return lastWeight(listWeightLogs);
}

/** 期間開始より前の最新記録。なければ期間内の最初の記録（開始日の記録が複数あれば最後の記録） */
function baselineWeight(listWeightLogs: WeightLogRecord[], range: DateRange): number | null {
  return (
    lastWeight(listWeightLogs, (recordDate) => recordDate < range.startDate) ??
    lastWeight(listWeightLogs, (recordDate) => recordDate === range.startDate) ??
    sortedWeights(listWeightLogs).find(
      (weightLog) => weightLog.recordedDate >= range.startDate && weightLog.recordedDate <= range.endDate,
    )?.weightKg ??
    null
  );
}

/** 期間開始時点からの体重変化（kg）。減少はマイナス。期間内に記録がなければ null */
export function calcWeightChange({ listWeightLogs, range }: CalcWeightChangeInput): CalcWeightChangeOutput {
  const listPeriodWeights = sortedWeights(listWeightLogs).filter(
    (weightLog) => weightLog.recordedDate >= range.startDate && weightLog.recordedDate <= range.endDate,
  );
  const baselineKg = baselineWeight(listWeightLogs, range);
  const latestKg = listPeriodWeights[listPeriodWeights.length - 1]?.weightKg;
  if (baselineKg == null || latestKg == null) return null;
  return round1(latestKg - baselineKg);
}

/** 期間内の実測散歩距離の合計（km） */
export function calcPeriodDistance({
  listWalkSessions,
  listWalkingDistances = [],
  range,
}: CalcPeriodDistanceInput): CalcPeriodDistanceOutput {
  const mapKmByDate = dailyDistanceKm(listWalkSessions, listWalkingDistances, range);
  let distanceKm = 0;
  for (const km of mapKmByDate.values()) distanceKm += km;
  return round1(distanceKm);
}

/** 体重変化のリード。より減った（変化が小さい）方がリード */
export function weightLead({ meChange, partnerChange }: WeightLeadInput): WeightLeadOutput {
  if (meChange == null || partnerChange == null) return null;
  const diffKg = round1(Math.abs(meChange - partnerChange));
  if (meChange < partnerChange) return { leader: MAP_LEADER_BY_NAME.ME, diffKg };
  if (partnerChange < meChange) return { leader: MAP_LEADER_BY_NAME.PARTNER, diffKg };
  return { leader: MAP_LEADER_BY_NAME.TIE, diffKg };
}

/** 距離のリード。より歩いた方がリード */
export function distanceLead({ meKm, partnerKm }: DistanceLeadInput): DistanceLeadOutput {
  if (partnerKm == null) return null;
  const diffKm = round1(Math.abs(meKm - partnerKm));
  if (meKm > partnerKm) return { leader: MAP_LEADER_BY_NAME.ME, diffKm };
  if (partnerKm > meKm) return { leader: MAP_LEADER_BY_NAME.PARTNER, diffKm };
  return { leader: MAP_LEADER_BY_NAME.TIE, diffKm };
}

/** 日付ごとに、その日以前で最新の体重を求める */
function weightsByDate(listWeightLogs: WeightLogRecord[], range: DateRange): Map<string, number | null> {
  const listSortedWeightLogs = sortedWeights(listWeightLogs);
  const mapWeightByDate = new Map<string, number | null>();
  let index = 0;
  let latestKg: number | null = null;
  for (const date of eachDate(range)) {
    while (index < listSortedWeightLogs.length && listSortedWeightLogs[index]!.recordedDate <= date) {
      latestKg = listSortedWeightLogs[index]!.weightKg;
      index++;
    }
    mapWeightByDate.set(date, latestKg);
  }
  return mapWeightByDate;
}

/** 日付ごとに、期間開始からの累計距離（km）を求める */
function dailyDistanceKm(
  listWalkSessions: WalkSessionRecord[],
  listWalkingDistances: WalkingDistanceRecord[],
  range: DateRange,
): Map<string, number> {
  const mapWalkKmByDate = new Map<string, number>();
  for (const walkSession of listWalkSessions) {
    const date = walkDateJst(walkSession.startedAt);
    if (date < range.startDate || date > range.endDate) continue;
    mapWalkKmByDate.set(date, (mapWalkKmByDate.get(date) ?? 0) + walkSession.distanceM / METERS_PER_KM);
  }
  const mapWalkingKmByDate = new Map<string, number>();
  for (const walkingDistance of listWalkingDistances) {
    if (walkingDistance.recordedDate < range.startDate || walkingDistance.recordedDate > range.endDate) continue;
    mapWalkingKmByDate.set(walkingDistance.recordedDate, walkingDistance.distanceKm);
  }
  const mapKmByDate = new Map<string, number>();
  for (const date of eachDate(range)) {
    mapKmByDate.set(date, Math.max(mapWalkKmByDate.get(date) ?? 0, mapWalkingKmByDate.get(date) ?? 0));
  }
  return mapKmByDate;
}

function calcCumulativeKm(
  listWalkSessions: WalkSessionRecord[],
  listWalkingDistances: WalkingDistanceRecord[],
  range: DateRange,
): Map<string, number> {
  const mapKmByDate = dailyDistanceKm(listWalkSessions, listWalkingDistances, range);
  const mapTotalKmByDate = new Map<string, number>();
  let distanceKm = 0;
  for (const date of eachDate(range)) {
    distanceKm += mapKmByDate.get(date) ?? 0;
    mapTotalKmByDate.set(date, round1(distanceKm));
  }
  return mapTotalKmByDate;
}

/** 体重変化の2本折れ線グラフ用データ（期間開始時点からの差分） */
export function buildWeightSeries({ listMeWeightLogs, listPartnerWeightLogs, range }: BuildWeightSeriesInput): BuildWeightSeriesOutput {
  const meBaselineKg = baselineWeight(listMeWeightLogs, range);
  const partnerBaselineKg = listPartnerWeightLogs ? baselineWeight(listPartnerWeightLogs, range) : null;
  const mapMeWeightByDate = weightsByDate(listMeWeightLogs, range);
  const mapPartnerWeightByDate = listPartnerWeightLogs ? weightsByDate(listPartnerWeightLogs, range) : null;
  return eachDate(range).map((date) => {
    const meWeightKg = mapMeWeightByDate.get(date);
    const partnerWeightKg = mapPartnerWeightByDate?.get(date);
    return {
      date,
      meChangeKg: meWeightKg != null && meBaselineKg != null ? round1(meWeightKg - meBaselineKg) : null,
      partnerChangeKg: partnerWeightKg != null && partnerBaselineKg != null ? round1(partnerWeightKg - partnerBaselineKg) : null,
    };
  });
}

/** 距離の2本折れ線グラフ用データ（期間開始からの累計距離） */
export function buildDistanceSeries({
  listMeWalkSessions,
  listPartnerWalkSessions,
  listMeWalkingDistances = [],
  listPartnerWalkingDistances = null,
  range,
}: BuildDistanceSeriesInput): BuildDistanceSeriesOutput {
  const mapMeKmByDate = calcCumulativeKm(listMeWalkSessions, listMeWalkingDistances, range);
  const mapPartnerKmByDate = listPartnerWalkSessions
    ? calcCumulativeKm(listPartnerWalkSessions, listPartnerWalkingDistances ?? [], range)
    : null;
  return eachDate(range).map((date) => ({
    date,
    meDistanceKm: mapMeKmByDate.get(date) ?? 0,
    partnerDistanceKm: mapPartnerKmByDate ? mapPartnerKmByDate.get(date) ?? 0 : null,
  }));
}
