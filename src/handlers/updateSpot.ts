import { SpotController } from "../controllers/spotController";
import type { UpdateSpotControllerInput, UpdateSpotControllerOutput } from "../controllers/models";
import { InMemoryMediaStorageRepository } from "../repositories/inMemoryMediaStorageRepository";
import { InMemorySpotRepository } from "../repositories/inMemorySpotRepository";
import { SpotService } from "../services/spot/spotService";

const controller = new SpotController(
  new SpotService(new InMemorySpotRepository(), new InMemoryMediaStorageRepository()),
);

export async function handler(event: UpdateSpotControllerInput): Promise<UpdateSpotControllerOutput> {
  return controller.updateSpot(event);
}
