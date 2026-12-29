import type {
  BuildDistanceSeriesInput,
  BuildDistanceSeriesOutput,
  BuildWeightSeriesInput,
  BuildWeightSeriesOutput,
  DateRange,
  DistanceInPeriodKmInput,
  DistanceInPeriodKmOutput,
  DistanceLeadInput,
  DistanceLeadOutput,
  LatestWeightInput,
  LatestWeightOutput,
  ResolvePeriodRangeInput,
  ResolvePeriodRangeOutput,
  TodayInJstInput,
  TodayInJstOutput,
  WeightChangeInPeriodInput,
  WeightChangeInPeriodOutput,
  WeightLeadInput,
  WeightLeadOutput,
} from "./models";
import type { WalkSessionRecord, WeightLogRecord } from "../../../repositories/models";

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function jstDate(date: Date): string {
  return new Date(date.getTime() + JST_OFFSET_MS).toISOString().slice(0, 10);
}

/** 日本時間の今日（YYYY-MM-DD） */
export function todayInJst({ now = new Date() }: TodayInJstInput = {}): TodayInJstOutput {
  return jstDate(now);
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function eachDate(range: DateRange): string[] {
  const listDates: string[] = [];
  for (let d = range.startDate; d <= range.endDate && listDates.length <= 3660; d = addDays(d, 1)) {
    listDates.push(d);
  }
  return listDates;
}

function walkDateJst(startedAt: string): string {
  const t = new Date(startedAt);
  return Number.isNaN(t.getTime()) ? startedAt.slice(0, 10) : jstDate(t);
}

/**
 * 期間の開始日と終了日を決める。終了日は今日。
 * - week: 今日を含む週の月曜日から
 * - month: 今月の1日から
 * - start: ふたりの最初の体重記録の日から（記録がなければ今日）
 */
export function resolvePeriodRange({ period, today, listFirstRecordDates }: ResolvePeriodRangeInput): ResolvePeriodRangeOutput {
  if (period === "week") {
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0=日曜
    return { startDate: addDays(today, -((weekday + 6) % 7)), endDate: today };
  }
  if (period === "month") {
    return { startDate: `${today.slice(0, 7)}-01`, endDate: today };
  }
  const first = listFirstRecordDates.filter((d): d is string => d != null).sort()[0];
  if (first && first < today) return { startDate: first, endDate: today };
  return { startDate: today, endDate: today };
}

function sortedWeights(listWeightLogs: WeightLogRecord[]): WeightLogRecord[] {
  return [...listWeightLogs].sort((a, b) => a.recordedDate.localeCompare(b.recordedDate));
}

function lastWeight(listWeightLogs: WeightLogRecord[], condition: (date: string) => boolean = () => true): number | null {
  let found: number | null = null;
  for (const log of sortedWeights(listWeightLogs)) {
    if (condition(log.recordedDate)) found = log.weightKg;
  }
  return found;
}

/** 最新の体重記録。なければ null */
export function latestWeight({ listWeightLogs }: LatestWeightInput): LatestWeightOutput {
  return lastWeight(listWeightLogs);
}

/** 期間開始より前の最新記録。なければ期間内の最初の記録（開始日の記録が複数あれば最後の記録） */
function baselineWeight(listWeightLogs: WeightLogRecord[], range: DateRange): number | null {
  return (
    lastWeight(listWeightLogs, (d) => d < range.startDate) ??
    lastWeight(listWeightLogs, (d) => d === range.startDate) ??
    sortedWeights(listWeightLogs).find(
      (l) => l.recordedDate >= range.startDate && l.recordedDate <= range.endDate,
    )?.weightKg ??
    null
  );
}

/** 期間開始時点からの体重変化（kg）。減少はマイナス。期間内に記録がなければ null */
export function weightChangeInPeriod({ listWeightLogs, range }: WeightChangeInPeriodInput): WeightChangeInPeriodOutput {
  const listWeightLogsInRange = sortedWeights(listWeightLogs).filter(
    (l) => l.recordedDate >= range.startDate && l.recordedDate <= range.endDate,
  );
  const baseline = baselineWeight(listWeightLogs, range);
  const last = listWeightLogsInRange[listWeightLogsInRange.length - 1]?.weightKg;
  if (baseline == null || last == null) return null;
  return round1(last - baseline);
}

/** 期間内の実測散歩距離の合計（km） */
export function distanceInPeriodKm({ listWalkSessions, range }: DistanceInPeriodKmInput): DistanceInPeriodKmOutput {
  let meters = 0;
  for (const w of listWalkSessions) {
    const d = walkDateJst(w.startedAt);
    if (d >= range.startDate && d <= range.endDate) meters += w.distanceM;
  }
  return round1(meters / 1000);
}

/** 体重変化のリード。より減った（変化が小さい）方がリード */
export function weightLead({ meChange, partnerChange }: WeightLeadInput): WeightLeadOutput {
  if (meChange == null || partnerChange == null) return null;
  const diffKg = round1(Math.abs(meChange - partnerChange));
  if (meChange < partnerChange) return { leader: "me", diffKg };
  if (partnerChange < meChange) return { leader: "partner", diffKg };
  return { leader: "tie", diffKg };
}

/** 距離のリード。より歩いた方がリード */
export function distanceLead({ meKm, partnerKm }: DistanceLeadInput): DistanceLeadOutput {
  if (partnerKm == null) return null;
  const diffKm = round1(Math.abs(meKm - partnerKm));
  if (meKm > partnerKm) return { leader: "me", diffKm };
  if (partnerKm > meKm) return { leader: "partner", diffKm };
  return { leader: "tie", diffKm };
}

/** 日付ごとに、その日以前で最新の体重を求める */
function weightsByDate(listWeightLogs: WeightLogRecord[], range: DateRange): Map<string, number | null> {
  const listSortedWeightLogs = sortedWeights(listWeightLogs);
  const mapWeightByDate = new Map<string, number | null>();
  let index = 0;
  let latest: number | null = null;
  for (const date of eachDate(range)) {
    while (index < listSortedWeightLogs.length && listSortedWeightLogs[index]!.recordedDate <= date) {
      latest = listSortedWeightLogs[index]!.weightKg;
      index++;
    }
    mapWeightByDate.set(date, latest);
  }
  return mapWeightByDate;
}

/** 日付ごとに、期間開始からの累計距離（km）を求める */
function cumulativeDistancesByDate(listWalkSessions: WalkSessionRecord[], range: DateRange): Map<string, number> {
  const mapDailyDistanceByDate = new Map<string, number>();
  for (const w of listWalkSessions) {
    const date = walkDateJst(w.startedAt);
    if (date < range.startDate || date > range.endDate) continue;
    mapDailyDistanceByDate.set(date, (mapDailyDistanceByDate.get(date) ?? 0) + w.distanceM);
  }
  const mapCumulativeDistanceByDate = new Map<string, number>();
  let meters = 0;
  for (const date of eachDate(range)) {
    meters += mapDailyDistanceByDate.get(date) ?? 0;
    mapCumulativeDistanceByDate.set(date, round1(meters / 1000));
  }
  return mapCumulativeDistanceByDate;
}

/** 体重変化の2本折れ線グラフ用データ（期間開始時点からの差分） */
export function buildWeightSeries({ listMeWeightLogs, listPartnerWeightLogs, range }: BuildWeightSeriesInput): BuildWeightSeriesOutput {
  const meBase = baselineWeight(listMeWeightLogs, range);
  const partnerBase = listPartnerWeightLogs ? baselineWeight(listPartnerWeightLogs, range) : null;
  const mapMeWeightByDate = weightsByDate(listMeWeightLogs, range);
  const mapPartnerWeightByDate = listPartnerWeightLogs ? weightsByDate(listPartnerWeightLogs, range) : null;
  return eachDate(range).map((date) => {
    const meW = mapMeWeightByDate.get(date);
    const partnerW = mapPartnerWeightByDate?.get(date);
    return {
      date,
      meChangeKg: meW != null && meBase != null ? round1(meW - meBase) : null,
      partnerChangeKg: partnerW != null && partnerBase != null ? round1(partnerW - partnerBase) : null,
    };
  });
}

/** 距離の2本折れ線グラフ用データ（期間開始からの累計距離） */
export function buildDistanceSeries({ listMeWalkSessions, listPartnerWalkSessions, range }: BuildDistanceSeriesInput): BuildDistanceSeriesOutput {
  const mapMeDistanceByDate = cumulativeDistancesByDate(listMeWalkSessions, range);
  const mapPartnerDistanceByDate = listPartnerWalkSessions ? cumulativeDistancesByDate(listPartnerWalkSessions, range) : null;
  return eachDate(range).map((date) => ({
    date,
    meDistanceKm: mapMeDistanceByDate.get(date) ?? 0,
    partnerDistanceKm: mapPartnerDistanceByDate ? mapPartnerDistanceByDate.get(date) ?? 0 : null,
  }));
}
