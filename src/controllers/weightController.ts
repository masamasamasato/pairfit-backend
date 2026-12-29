import type { WeightService } from "../services/weight/weightService";
import {
  toErrorResponse,
  toListWeightsControllerOutput,
  toListWeightsServiceInput,
  type ListWeightsControllerInput,
  type ListWeightsControllerOutput,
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
}
