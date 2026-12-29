import { SpotController } from "../controllers/spotController";
import type { ListSpotsControllerInput, ListSpotsControllerOutput } from "../controllers/models";
import { InMemoryMediaStorageRepository } from "../repositories/inMemoryMediaStorageRepository";
import { InMemorySpotRepository } from "../repositories/inMemorySpotRepository";
import { SpotService } from "../services/spot/spotService";

const controller = new SpotController(
  new SpotService(new InMemorySpotRepository(), new InMemoryMediaStorageRepository()),
);

export async function handler(event: ListSpotsControllerInput): Promise<ListSpotsControllerOutput> {
  return controller.listSpots(event);
}
