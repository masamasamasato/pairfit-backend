import type { WeightRepository } from "../../repositories/weightRepository";
import { todayInJst } from "../home/logic/periodDiffLogic";
import { runListWeightsFlow } from "./flow/listWeightsFlow";
import type { ListWeightsInput, ListWeightsOutput } from "./models";

export class WeightService {
  constructor(
    private readonly repository: WeightRepository,
    private readonly nowProvider: () => Date = () => new Date(),
  ) {}

  async listWeights(input: ListWeightsInput): Promise<ListWeightsOutput> {
    const today = todayInJst({ now: this.nowProvider() });
    return runListWeightsFlow({ ...input, today }, this.repository);
  }
}
