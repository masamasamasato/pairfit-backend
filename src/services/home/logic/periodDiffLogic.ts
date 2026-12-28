// 期間（先週比・先月比・スタート比）の範囲、体重変化、距離、リード差、グラフ用系列の計算。
// 副作用のない純粋関数だけを置く。
import type { components } from "../../../generated/api-types";
import type { WalkSessionRecord, WeightLogRecord } from "../../../repositories/homeRepository";

export type Period = components["parameters"]["Period"];
export type Leader = components["schemas"]["Leader"];

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** 日本時間の今日（YYYY-MM-DD） */
export function todayInJst(now: Date = new Date()): string {
  return new Date(now.getTime() + JST_OFFSET_MS).toISOString().slice(0, 10);
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function eachDate(range: DateRange): string[] {
  const dates: string[] = [];
  for (let d = range.startDate; d <= range.endDate; d = addDays(d, 1)) {
    dates.push(d);
    if (dates.length > 3660) break;
  }
  return dates;
}

/** 散歩の開始日時を日本時間の日付にする */
export function walkDateJst(startedAt: string): string {
  const t = new Date(startedAt);
  if (Number.isNaN(t.getTime())) return startedAt.slice(0, 10);
  return new Date(t.getTime() + JST_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * 期間の開始日と終了日を決める。終了日は今日。
 * - week: 今日を含む週の月曜日から
 * - month: 今月の1日から
 * - start: ふたりの最初の体重記録または散歩記録の日から（記録がなければ今日）
 */
export function resolvePeriodRange(
  period: Period,
  today: string,
  firstRecordDates: (string | null)[],
): DateRange {
  if (period === "week") {
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0=日曜
    const sinceMonday = (weekday + 6) % 7;
    return { startDate: addDays(today, -sinceMonday), endDate: today };
  }
  if (period === "month") {
    return { startDate: `${today.slice(0, 7)}-01`, endDate: today };
  }
  const first = firstRecordDates.filter((d): d is string => d != null).sort()[0];
  return { startDate: first && first < today ? first : today, endDate: today };
}

function sortedWeights(logs: WeightLogRecord[]): WeightLogRecord[] {
  return [...logs].sort((a, b) => a.recordedDate.localeCompare(b.recordedDate));
}

/** 指定日以前の最新の体重。なければ null */
export function latestWeightOnOrBefore(logs: WeightLogRecord[], date: string): number | null {
  let found: number | null = null;
  for (const log of sortedWeights(logs)) {
    if (log.recordedDate <= date) found = log.weightKg;
  }
  return found;
}

/** 最新の体重記録。なければ null */
export function latestWeight(logs: WeightLogRecord[]): number | null {
  const sorted = sortedWeights(logs);
  return sorted.length > 0 ? (sorted[sorted.length - 1]?.weightKg ?? null) : null;
}

/**
 * 期間開始時点の基準体重。
 * 開始日以前の最新記録、なければ期間内の最初の記録。
 */
function baselineWeight(logs: WeightLogRecord[], range: DateRange): number | null {
  const before = latestWeightOnOrBefore(logs, range.startDate);
  if (before != null) {
    // 開始日当日の記録があれば、その前の記録を基準にする（当日の変化を差分に含める）
    const earlier = sortedWeights(logs).filter((l) => l.recordedDate < range.startDate);
    const onStart = logs.some((l) => l.recordedDate === range.startDate);
    if (onStart && earlier.length > 0) return earlier[earlier.length - 1]?.weightKg ?? before;
    if (onStart) return before;
    return before;
  }
  const inRange = sortedWeights(logs).filter(
    (l) => l.recordedDate >= range.startDate && l.recordedDate <= range.endDate,
  );
  return inRange[0]?.weightKg ?? null;
}

/**
 * 期間開始時点からの体重変化（kg）。減少はマイナス。
 * 期間内に記録がなければ null。
 */
export function weightChangeInPeriod(logs: WeightLogRecord[], range: DateRange): number | null {
  const inRange = sortedWeights(logs).filter(
    (l) => l.recordedDate >= range.startDate && l.recordedDate <= range.endDate,
  );
  if (inRange.length === 0) return null;
  const baseline = baselineWeight(logs, range);
  const last = inRange[inRange.length - 1]?.weightKg;
  if (baseline == null || last == null) return null;
  return round1(last - baseline);
}

/** 期間内の実測散歩距離の合計（km） */
export function distanceInPeriodKm(walks: WalkSessionRecord[], range: DateRange): number {
  const meters = walks
    .filter((w) => {
      const d = walkDateJst(w.startedAt);
      return d >= range.startDate && d <= range.endDate;
    })
    .reduce((sum, w) => sum + w.distanceM, 0);
  return round1(meters / 1000);
}

/** 体重変化のリード。より減った（変化が小さい）方がリード */
export function weightLead(
  meChange: number | null,
  partnerChange: number | null,
): { leader: Leader; diff_kg: number } | null {
  if (meChange == null || partnerChange == null) return null;
  const leader: Leader = meChange < partnerChange ? "me" : partnerChange < meChange ? "partner" : "tie";
  return { leader, diff_kg: round1(Math.abs(meChange - partnerChange)) };
}

/** 距離のリード。より歩いた方がリード */
export function distanceLead(
  meKm: number,
  partnerKm: number | null,
): { leader: Leader; diff_km: number } | null {
  if (partnerKm == null) return null;
  const leader: Leader = meKm > partnerKm ? "me" : partnerKm > meKm ? "partner" : "tie";
  return { leader, diff_km: round1(Math.abs(meKm - partnerKm)) };
}

export interface WeightSeriesPoint {
  date: string;
  me_change_kg: number | null;
  partner_change_kg: number | null;
}

/** 体重変化の2本折れ線グラフ用データ（期間開始時点からの差分） */
export function buildWeightSeries(
  meLogs: WeightLogRecord[],
  partnerLogs: WeightLogRecord[] | null,
  range: DateRange,
): WeightSeriesPoint[] {
  const meBase = baselineWeight(meLogs, range);
  const partnerBase = partnerLogs ? baselineWeight(partnerLogs, range) : null;
  return eachDate(range).map((date) => {
    const meW = latestWeightOnOrBefore(meLogs, date);
    const partnerW = partnerLogs ? latestWeightOnOrBefore(partnerLogs, date) : null;
    const meHas = meLogs.some((l) => l.recordedDate <= date && l.recordedDate >= range.startDate) || meBase != null;
    return {
      date,
      me_change_kg: meHas && meW != null && meBase != null && date >= range.startDate ? round1(meW - meBase) : null,
      partner_change_kg:
        partnerLogs && partnerW != null && partnerBase != null ? round1(partnerW - partnerBase) : null,
    };
  });
}

export interface DistanceSeriesPoint {
  date: string;
  me_distance_km: number;
  partner_distance_km: number | null;
}

function cumulativeKm(walks: WalkSessionRecord[], startDate: string, date: string): number {
  const meters = walks
    .filter((w) => {
      const d = walkDateJst(w.startedAt);
      return d >= startDate && d <= date;
    })
    .reduce((sum, w) => sum + w.distanceM, 0);
  return round1(meters / 1000);
}

/** 距離の2本折れ線グラフ用データ（期間開始からの累計距離） */
export function buildDistanceSeries(
  meWalks: WalkSessionRecord[],
  partnerWalks: WalkSessionRecord[] | null,
  range: DateRange,
): DistanceSeriesPoint[] {
  return eachDate(range).map((date) => ({
    date,
    me_distance_km: cumulativeKm(meWalks, range.startDate, date),
    partner_distance_km: partnerWalks ? cumulativeKm(partnerWalks, range.startDate, date) : null,
  }));
}
