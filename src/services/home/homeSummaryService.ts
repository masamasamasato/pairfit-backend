// ホーム集計ユースケースの境界。Controller からはこの Service だけを呼ぶ。
// 処理の流れは flow/getHomeSummaryFlow.ts に書く。
import type { components } from "../../generated/api-types";
import type { HomeRepository } from "../../repositories/homeRepository";
import { getHomeSummaryFlow } from "./flow/getHomeSummaryFlow";
import { todayInJst, type Period } from "./logic/periodDiffLogic";

type HomeSummary = components["schemas"]["HomeSummary"];

export class HomeSummaryService {
  constructor(
    private readonly repository: HomeRepository,
    private readonly today: () => string = () => todayInJst(),
  ) {}

  getHomeSummary(userId: string, period: Period): Promise<HomeSummary> {
    return getHomeSummaryFlow(this.repository, userId, period, this.today());
  }
}
