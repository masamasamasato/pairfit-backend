import { ISO_DATE_LENGTH, UTC_MIDNIGHT_SUFFIX } from "../../../constants";
import type {
  FilterWeightLogsNewestInput,
  FilterWeightLogsNewestOutput,
  IsValidCalendarDateInput,
  IsValidCalendarDateOutput,
} from "./models";

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** 期間内の体重記録を抽出し、日付の新しい順に並べる */
export function filterWeightLogsNewest({
  listWeightLogs,
  range,
}: FilterWeightLogsNewestInput): FilterWeightLogsNewestOutput {
  return listWeightLogs
    .filter((log) => log.recordedDate >= range.startDate && log.recordedDate <= range.endDate)
    .sort((earlier, later) => later.recordedDate.localeCompare(earlier.recordedDate));
}

/** YYYY-MM-DD 形式の実在する暦日かを判定する */
export function isValidCalendarDate({ dateText }: IsValidCalendarDateInput): IsValidCalendarDateOutput {
  if (typeof dateText !== "string" || !ISO_DATE_PATTERN.test(dateText)) return false;
  const parsed = new Date(`${dateText}${UTC_MIDNIGHT_SUFFIX}`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, ISO_DATE_LENGTH) === dateText;
}
