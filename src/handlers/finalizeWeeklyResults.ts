import { WeeklyResultController } from "../controllers/weeklyResultController";
import { InMemoryWeeklyResultRepository } from "../repositories/inMemoryWeeklyResultRepository";
import { WeeklyResultService } from "../services/weeklyResult/weeklyResultService";

// DynamoDB 実装ができたら、ここを差し替える。
const controller = new WeeklyResultController(new WeeklyResultService(new InMemoryWeeklyResultRepository()));

export const handler = async (event: { now?: string } = {}): Promise<{ savedCount: number; skipped: boolean }> =>
  controller.finalizeWeeklyResults(event);
