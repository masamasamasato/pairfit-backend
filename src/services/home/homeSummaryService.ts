import type { HomeRepository } from "../../repositories/homeRepository";
import { getHomeSummaryFlow } from "./flow/getHomeSummaryFlow";
import { todayInJst } from "./logic/periodDiffLogic";
import type { GetHomeSummaryInput, GetHomeSummaryOutput } from "./models";

export class HomeSummaryService {
  constructor(
    private readonly repository: HomeRepository,
    private readonly today: () => string = todayInJst,
  ) {}

  async getHomeSummary(homeInput: GetHomeSummaryInput): Promise<GetHomeSummaryOutput> {
    return getHomeSummaryFlow(this.repository, { ...homeInput, today: this.today() });
  }
}
