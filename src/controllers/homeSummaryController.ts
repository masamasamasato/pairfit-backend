import type { HomeSummaryService } from "../services/home/homeSummaryService";
import {
  toErrorResponse,
  toHomeControllerOutput,
  toHomeServiceInput,
  type HomeControllerInput,
  type HomeControllerOutput,
} from "./models";

export class HomeSummaryController {
  constructor(private readonly service: HomeSummaryService) {}

  async getHomeSummary(
    homeEvent: HomeControllerInput,
  ): Promise<HomeControllerOutput> {
    try {
      const summary = await this.service.getHomeSummary(toHomeServiceInput(homeEvent));
      return toHomeControllerOutput(summary);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
