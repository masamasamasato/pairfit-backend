import type { WeightLogRecord } from "../../repositories/models";
import type { Period } from "../home/logic/models";

export interface ListWeightsInput {
  userId: unknown;
  period?: unknown;
}

export interface ListWeightsOutput {
  period: Period;
  latestWeightKg: number | null;
  changeKg: number | null;
  targetWeightKg: number | null;
  listRecords: WeightLogRecord[];
}

export interface ListWeightsFlowInput extends ListWeightsInput {
  today: string;
}
export type ListWeightsFlowOutput = ListWeightsOutput;

export function toListWeightsFlowOutput(input: ListWeightsFlowOutput): ListWeightsFlowOutput {
  return input;
}
