// ホーム集計ユースケースの境界。Controller からはこの Service だけを呼ぶ。
// 処理の流れと業務エラーは flow/getHomeSummaryFlow.ts に書く。
import type { HomeRepository } from "../../repositories/homeRepository";
import { getHomeSummaryFlow } from "./flow/getHomeSummaryFlow";
import { todayInJst } from "./logic/periodDiffLogic";
import type { GetHomeSummaryInput, GetHomeSummaryOutput } from "./models";

export class HomeSummaryService {
  constructor(
    private readonly repository: HomeRepository,
    private readonly today: () => string = () => todayInJst({}),
  ) {}

  async getHomeSummary(input: GetHomeSummaryInput): Promise<GetHomeSummaryOutput> {
    return getHomeSummaryFlow(this.repository, { ...input, today: this.today() });
  }
}
