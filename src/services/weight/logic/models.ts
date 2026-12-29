import type { WeightLogRecord } from "../../../repositories/models";
import type { DateRange } from "../../home/logic/models";

export interface FilterWeightLogsNewestInput {
  listWeightLogs: WeightLogRecord[];
  range: DateRange;
}
export type FilterWeightLogsNewestOutput = WeightLogRecord[];

export interface IsValidCalendarDateInput {
  dateText: unknown;
}
export type IsValidCalendarDateOutput = boolean;
