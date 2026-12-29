import type { HomeSummaryService } from "../services/home/homeSummaryService";
import {
  toErrorResponse,
  toGetHomeSummaryControllerOutput,
  toGetHomeSummaryServiceInput,
  type GetHomeSummaryControllerInput,
  type GetHomeSummaryControllerOutput,
} from "./models";

export class HomeSummaryController {
  constructor(private readonly service: HomeSummaryService) {}

  async getHomeSummary(
    homeEvent: GetHomeSummaryControllerInput,
  ): Promise<GetHomeSummaryControllerOutput> {
    try {
      const summary = await this.service.getHomeSummary(toGetHomeSummaryServiceInput(homeEvent));
      return toGetHomeSummaryControllerOutput(summary);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
