import type { WeeklyResultRepository } from "../../repositories/weeklyResultRepository";
import { finalizeWeeklyResultsFlow } from "./flow/finalizeWeeklyResultsFlow";
import type { FinalizeWeeklyResultsInput, FinalizeWeeklyResultsOutput } from "./models";

export class WeeklyResultService {
  constructor(private readonly repository: WeeklyResultRepository) {}

  async finalizeWeeklyResults(input: FinalizeWeeklyResultsInput): Promise<FinalizeWeeklyResultsOutput> {
    return finalizeWeeklyResultsFlow(this.repository, input);
  }
}
