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
import type { WeightLogRecord } from "../../../repositories/models";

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
  const dates: string[] = [];
  for (let d = range.startDate; d <= range.endDate && dates.length <= 3660; d = addDays(d, 1)) {
    dates.push(d);
  }
  return dates;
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
export function resolvePeriodRange({ period, today, firstRecordDates }: ResolvePeriodRangeInput): ResolvePeriodRangeOutput {
  let startDate = today;
  if (period === "week") {
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0=日曜
    startDate = addDays(today, -((weekday + 6) % 7));
  } else if (period === "month") {
    startDate = `${today.slice(0, 7)}-01`;
  } else {
    const first = firstRecordDates.filter((d): d is string => d != null).sort()[0];
    if (first && first < today) startDate = first;
  }
  return { startDate, endDate: today };
}

function sortedWeights(logs: WeightLogRecord[]): WeightLogRecord[] {
  return [...logs].sort((a, b) => a.recordedDate.localeCompare(b.recordedDate));
}

function lastWeight(logs: WeightLogRecord[], condition: (date: string) => boolean = () => true): number | null {
  let found: number | null = null;
  for (const log of sortedWeights(logs)) {
    if (condition(log.recordedDate)) found = log.weightKg;
  }
  return found;
}

/** 最新の体重記録。なければ null */
export function latestWeight({ logs }: LatestWeightInput): LatestWeightOutput {
  return lastWeight(logs);
}

/** 期間開始より前の最新記録。なければ期間内の最初の記録（開始日の記録が複数あれば最後の記録） */
function baselineWeight(logs: WeightLogRecord[], range: DateRange): number | null {
  return (
    lastWeight(logs, (d) => d < range.startDate) ??
    lastWeight(logs, (d) => d === range.startDate) ??
    sortedWeights(logs).find(
      (l) => l.recordedDate >= range.startDate && l.recordedDate <= range.endDate,
    )?.weightKg ??
    null
  );
}

/** 期間開始時点からの体重変化（kg）。減少はマイナス。期間内に記録がなければ null */
export function weightChangeInPeriod({ logs, range }: WeightChangeInPeriodInput): WeightChangeInPeriodOutput {
  const inRange = sortedWeights(logs).filter(
    (l) => l.recordedDate >= range.startDate && l.recordedDate <= range.endDate,
  );
  const baseline = baselineWeight(logs, range);
  const last = inRange[inRange.length - 1]?.weightKg;
  if (baseline == null || last == null) return null;
  return round1(last - baseline);
}

/** 期間内の実測散歩距離の合計（km） */
export function distanceInPeriodKm({ walks, range }: DistanceInPeriodKmInput): DistanceInPeriodKmOutput {
  let meters = 0;
  for (const w of walks) {
    const d = walkDateJst(w.startedAt);
    if (d >= range.startDate && d <= range.endDate) meters += w.distanceM;
  }
  return round1(meters / 1000);
}

/** 体重変化のリード。より減った（変化が小さい）方がリード */
export function weightLead({ meChange, partnerChange }: WeightLeadInput): WeightLeadOutput {
  if (meChange == null || partnerChange == null) return null;
  return {
    leader: meChange < partnerChange ? "me" : partnerChange < meChange ? "partner" : "tie",
    diffKg: round1(Math.abs(meChange - partnerChange)),
  };
}

/** 距離のリード。より歩いた方がリード */
export function distanceLead({ meKm, partnerKm }: DistanceLeadInput): DistanceLeadOutput {
  if (partnerKm == null) return null;
  return {
    leader: meKm > partnerKm ? "me" : partnerKm > meKm ? "partner" : "tie",
    diffKm: round1(Math.abs(meKm - partnerKm)),
  };
}

/** 体重変化の2本折れ線グラフ用データ（期間開始時点からの差分） */
export function buildWeightSeries({ meLogs, partnerLogs, range }: BuildWeightSeriesInput): BuildWeightSeriesOutput {
  const meBase = baselineWeight(meLogs, range);
  const partnerBase = partnerLogs ? baselineWeight(partnerLogs, range) : null;
  return eachDate(range).map((date) => {
    const meW = lastWeight(meLogs, (d) => d <= date);
    const partnerW = partnerLogs ? lastWeight(partnerLogs, (d) => d <= date) : null;
    return {
      date,
      meChangeKg: meW != null && meBase != null ? round1(meW - meBase) : null,
      partnerChangeKg: partnerW != null && partnerBase != null ? round1(partnerW - partnerBase) : null,
    };
  });
}

/** 距離の2本折れ線グラフ用データ（期間開始からの累計距離） */
export function buildDistanceSeries({ meWalks, partnerWalks, range }: BuildDistanceSeriesInput): BuildDistanceSeriesOutput {
  return eachDate(range).map((date) => ({
    date,
    meDistanceKm: distanceInPeriodKm({ walks: meWalks, range: { startDate: range.startDate, endDate: date } }),
    partnerDistanceKm: partnerWalks
      ? distanceInPeriodKm({ walks: partnerWalks, range: { startDate: range.startDate, endDate: date } })
      : null,
  }));
}
