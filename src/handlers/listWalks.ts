import { WalkController } from "../controllers/walkController";
import type { ListWalksControllerInput, ListWalksControllerOutput } from "../controllers/models";
import { InMemoryMediaStorageRepository } from "../repositories/inMemoryMediaStorageRepository";
import { InMemoryWalkRepository } from "../repositories/inMemoryWalkRepository";
import { WalkService } from "../services/walk/walkService";

const controller = new WalkController(
  new WalkService(new InMemoryWalkRepository(), new InMemoryMediaStorageRepository()),
);

export async function handler(event: ListWalksControllerInput): Promise<ListWalksControllerOutput> {
  return controller.listWalks(event);
}
