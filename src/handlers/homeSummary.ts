// GET /v1/home/summary の Lambda エントリポイント。
// Repository・Service・Controller を組み立てて Controller に渡すだけ。
import { HomeSummaryController } from "../controllers/homeSummaryController";
import type {
  GetHomeSummaryControllerInput,
  GetHomeSummaryControllerOutput,
} from "../controllers/models";
import { InMemoryHomeRepository } from "../repositories/inMemoryHomeRepository";
import { HomeSummaryService } from "../services/home/homeSummaryService";

// DynamoDB 実装ができたら、ここを差し替える。
const repository = new InMemoryHomeRepository();
const service = new HomeSummaryService(repository);
const controller = new HomeSummaryController(service);

export const handler = async (
  event: GetHomeSummaryControllerInput,
): Promise<GetHomeSummaryControllerOutput> => controller.getHomeSummary(event);
