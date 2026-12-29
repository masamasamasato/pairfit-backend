import type { WeightService } from "../services/weight/weightService";
import {
  toDeleteWeightControllerOutput,
  toDeleteWeightServiceInput,
  toErrorResponse,
  toListWeightsControllerOutput,
  toListWeightsServiceInput,
  toSaveWeightControllerOutput,
  toSaveWeightServiceInput,
  type ListWeightsControllerInput,
  type ListWeightsControllerOutput,
  type SaveWeightControllerInput,
  type DeleteWeightControllerInput,
  type DeleteWeightControllerOutput,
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

  async deleteWeight(event: DeleteWeightControllerInput): Promise<DeleteWeightControllerOutput> {
    try {
      await this.service.deleteWeight(toDeleteWeightServiceInput(event));
      return toDeleteWeightControllerOutput();
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
