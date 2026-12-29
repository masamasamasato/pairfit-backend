import { SpotController } from "../controllers/spotController";
import type { CreateSpotControllerInput, CreateSpotControllerOutput } from "../controllers/models";
import { InMemoryMediaStorageRepository } from "../repositories/inMemoryMediaStorageRepository";
import { InMemorySpotRepository } from "../repositories/inMemorySpotRepository";
import { SpotService } from "../services/spot/spotService";

const controller = new SpotController(
  new SpotService(new InMemorySpotRepository(), new InMemoryMediaStorageRepository()),
);

export async function handler(event: CreateSpotControllerInput): Promise<CreateSpotControllerOutput> {
  return controller.createSpot(event);
}
