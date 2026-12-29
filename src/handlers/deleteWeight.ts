import { WeightController } from "../controllers/weightController";
import type { DeleteWeightControllerInput, DeleteWeightControllerOutput } from "../controllers/models";
import { InMemoryWeightRepository } from "../repositories/inMemoryWeightRepository";
import { WeightService } from "../services/weight/weightService";

const controller = new WeightController(new WeightService(new InMemoryWeightRepository()));

export async function handler(event: DeleteWeightControllerInput): Promise<DeleteWeightControllerOutput> {
  return controller.deleteWeight(event);
}
