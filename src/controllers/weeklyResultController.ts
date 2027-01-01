import type { WeeklyResultService } from "../services/weeklyResult/weeklyResultService";
import type { FinalizeWeeklyResultsOutput } from "../services/weeklyResult/models";

export interface FinalizeWeeklyResultsControllerInput {
  now?: string;
}

export class WeeklyResultController {
  constructor(private readonly service: WeeklyResultService) {}

  async finalizeWeeklyResults(
    event: FinalizeWeeklyResultsControllerInput,
  ): Promise<FinalizeWeeklyResultsOutput> {
    const now = event.now ? new Date(event.now) : new Date();
    return this.service.finalizeWeeklyResults({ now });
  }
}
