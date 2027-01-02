import { HomeSummaryController } from "../controllers/homeSummaryController";
import type { GetHomeSummaryControllerInput, GetHomeSummaryControllerOutput } from "../controllers/models";
import { InMemoryHomeRepository } from "../repositories/inMemoryHomeRepository";
import { InMemoryPairRepository } from "../repositories/inMemoryPairRepository";
import { sharedWalkRepository } from "../repositories/inMemoryWalkRepository";
import { sharedWeeklyResultRepository } from "../repositories/inMemoryWeeklyResultRepository";
import { HomeSummaryService } from "../services/home/homeSummaryService";
import { todayInJst } from "../services/home/logic/periodDiffLogic";

// DynamoDB 実装ができたら、ここを差し替える。
const controller = new HomeSummaryController(new HomeSummaryService(
  new InMemoryHomeRepository(),
  todayInJst,
  {
    weeklyResultRepository: sharedWeeklyResultRepository,
    pairRepository: new InMemoryPairRepository(),
    walkRepository: sharedWalkRepository,
  },
));

export const handler = async (event: GetHomeSummaryControllerInput): Promise<GetHomeSummaryControllerOutput> =>
  controller.getHomeSummary(event);
