import type { WeightRepository } from "../../repositories/weightRepository";
import { todayInJst } from "../home/logic/periodDiffLogic";
import { runListWeightsFlow } from "./flow/listWeightsFlow";
import { runDeleteWeightFlow } from "./flow/deleteWeightFlow";
import { runSaveWeightFlow } from "./flow/saveWeightFlow";
import type { DeleteWeightInput, DeleteWeightOutput, ListWeightsInput, ListWeightsOutput, SaveWeightInput, SaveWeightOutput } from "./models";

export class WeightService {
  constructor(
    private readonly repository: WeightRepository,
    private readonly nowProvider: () => Date = () => new Date(),
  ) {}

  async listWeights(input: ListWeightsInput): Promise<ListWeightsOutput> {
    const today = todayInJst({ now: this.nowProvider() });
    return runListWeightsFlow({ ...input, today }, this.repository);
  }

  async saveWeight(input: SaveWeightInput): Promise<SaveWeightOutput> {
    return runSaveWeightFlow({ ...input, now: this.nowProvider().toISOString() }, this.repository);
  }

  async deleteWeight(input: DeleteWeightInput): Promise<DeleteWeightOutput> {
    return runDeleteWeightFlow(input, this.repository);
  }
}
