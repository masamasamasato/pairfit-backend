import { WeightController } from "../controllers/weightController";
import type { SaveWeightControllerInput, SaveWeightControllerOutput } from "../controllers/models";
import { InMemoryWeightRepository } from "../repositories/inMemoryWeightRepository";
import { WeightService } from "../services/weight/weightService";

const controller = new WeightController(new WeightService(new InMemoryWeightRepository()));

export async function handler(event: SaveWeightControllerInput): Promise<SaveWeightControllerOutput> {
  return controller.saveWeight(event);
}
