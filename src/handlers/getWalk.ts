import { WalkController } from "../controllers/walkController";
import type { GetWalkControllerInput, GetWalkControllerOutput } from "../controllers/models";
import { InMemoryMediaStorageRepository } from "../repositories/inMemoryMediaStorageRepository";
import { InMemoryWalkRepository } from "../repositories/inMemoryWalkRepository";
import { WalkService } from "../services/walk/walkService";

const controller = new WalkController(
  new WalkService(new InMemoryWalkRepository(), new InMemoryMediaStorageRepository()),
);

export async function handler(event: GetWalkControllerInput): Promise<GetWalkControllerOutput> {
  return controller.getWalk(event);
}
