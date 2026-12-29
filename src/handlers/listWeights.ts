import { WeightController } from "../controllers/weightController";
import type { ListWeightsControllerInput, ListWeightsControllerOutput } from "../controllers/models";
import { InMemoryWeightRepository } from "../repositories/inMemoryWeightRepository";
import { WeightService } from "../services/weight/weightService";

const controller = new WeightController(new WeightService(new InMemoryWeightRepository()));

export async function handler(event: ListWeightsControllerInput): Promise<ListWeightsControllerOutput> {
  return controller.listWeights(event);
}
