import { SpotController } from "../controllers/spotController";
import type { DeleteSpotControllerInput, DeleteSpotControllerOutput } from "../controllers/models";
import { InMemoryMediaStorageRepository } from "../repositories/inMemoryMediaStorageRepository";
import { InMemorySpotRepository } from "../repositories/inMemorySpotRepository";
import { SpotService } from "../services/spot/spotService";

const controller = new SpotController(
  new SpotService(new InMemorySpotRepository(), new InMemoryMediaStorageRepository()),
);

export async function handler(event: DeleteSpotControllerInput): Promise<DeleteSpotControllerOutput> {
  return controller.deleteSpot(event);
}
