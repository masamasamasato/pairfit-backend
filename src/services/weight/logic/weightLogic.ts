import type { FilterWeightLogsNewestInput, FilterWeightLogsNewestOutput } from "./models";

/** 期間内の体重記録を抽出し、日付の新しい順に並べる */
export function filterWeightLogsNewest({
  listWeightLogs,
  range,
}: FilterWeightLogsNewestInput): FilterWeightLogsNewestOutput {
  return listWeightLogs
    .filter((log) => log.recordedDate >= range.startDate && log.recordedDate <= range.endDate)
    .sort((earlier, later) => later.recordedDate.localeCompare(earlier.recordedDate));
}
