// GET /v1/home/summary の HTTP 入口と出口。
// models.ts の変換関数と Service を呼び出すだけ。
// ビジネスロジックは書かない。Repository は直接呼ばない。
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
    input: GetHomeSummaryControllerInput,
  ): Promise<GetHomeSummaryControllerOutput> {
    try {
      const summary = await this.service.getHomeSummary(toGetHomeSummaryServiceInput(input));
      return toGetHomeSummaryControllerOutput(summary);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
