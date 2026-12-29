import { HomeSummaryController } from "../controllers/homeSummaryController";
import type { GetHomeSummaryControllerInput, GetHomeSummaryControllerOutput } from "../controllers/models";
import { InMemoryHomeRepository } from "../repositories/inMemoryHomeRepository";
import { HomeSummaryService } from "../services/home/homeSummaryService";

// DynamoDB 実装ができたら、ここを差し替える。
const controller = new HomeSummaryController(new HomeSummaryService(new InMemoryHomeRepository()));

export const handler = async (event: GetHomeSummaryControllerInput): Promise<GetHomeSummaryControllerOutput> =>
  controller.getHomeSummary(event);
