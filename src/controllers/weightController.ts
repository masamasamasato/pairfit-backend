import type { WeightService } from "../services/weight/weightService";
import {
  toErrorResponse,
  toListWeightsControllerOutput,
  toListWeightsServiceInput,
  toSaveWeightControllerOutput,
  toSaveWeightServiceInput,
  type ListWeightsControllerInput,
  type ListWeightsControllerOutput,
  type SaveWeightControllerInput,
  type SaveWeightControllerOutput,
} from "./models";

export class WeightController {
  constructor(private readonly service: WeightService) {}

  async listWeights(event: ListWeightsControllerInput): Promise<ListWeightsControllerOutput> {
    try {
      const history = await this.service.listWeights(toListWeightsServiceInput(event));
      return toListWeightsControllerOutput(history);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }

  async saveWeight(event: SaveWeightControllerInput): Promise<SaveWeightControllerOutput> {
    try {
      const saved = await this.service.saveWeight(toSaveWeightServiceInput(event));
      return toSaveWeightControllerOutput(saved);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
