// GET /v1/home/summary の Lambda エントリポイント。
// Repository・Service・Controller を組み立てて Controller に渡すだけ。
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { HomeSummaryController } from "../controllers/homeSummaryController";
import { InMemoryHomeRepository } from "../repositories/inMemoryHomeRepository";
import { HomeSummaryService } from "../services/home/homeSummaryService";

// DynamoDB 実装ができたら、ここを差し替える。
const repository = new InMemoryHomeRepository();
const service = new HomeSummaryService(repository);
const controller = new HomeSummaryController(service);

export const handler = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> => controller.getHomeSummary(event);
