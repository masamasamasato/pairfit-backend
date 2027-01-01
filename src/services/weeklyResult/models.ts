export interface FinalizeWeeklyResultsInput {
  now: Date;
}

export interface FinalizeWeeklyResultsOutput {
  savedCount: number;
  skipped: boolean;
}

export type FinalizeWeeklyResultsFlowInput = FinalizeWeeklyResultsInput;
export type FinalizeWeeklyResultsFlowOutput = FinalizeWeeklyResultsOutput;
