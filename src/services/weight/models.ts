import type { WeightLogRecord } from "../../repositories/models";
import type { Period } from "../home/logic/models";

export interface ListWeightsInput {
  userId: unknown;
  period?: unknown;
}

export interface ListWeightsOutput {
  period: Exclude<Period, "last_week">;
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

export interface SaveWeightInput {
  userId: unknown;
  isValidBody: boolean;
  recordedDate?: unknown;
  weightKg?: unknown;
}

export interface SaveWeightOutput {
  recordedDate: string;
  weightKg: number;
  updatedAt: string;
}

export interface SaveWeightFlowInput extends SaveWeightInput {
  now: string;
}
export type SaveWeightFlowOutput = SaveWeightOutput;

export function toSaveWeightFlowOutput(input: SaveWeightFlowOutput): SaveWeightFlowOutput {
  return input;
}

export interface DeleteWeightInput {
  userId: unknown;
  recordedDate: unknown;
}
export type DeleteWeightFlowInput = DeleteWeightInput;
export type DeleteWeightOutput = void;
export type DeleteWeightFlowOutput = void;
