import { WalkController } from "../controllers/walkController";
import type { CreateWalkControllerInput, CreateWalkControllerOutput } from "../controllers/models";
import { InMemoryMediaStorageRepository } from "../repositories/inMemoryMediaStorageRepository";
import { InMemoryPairRepository } from "../repositories/inMemoryPairRepository";
import { sharedWalkRepository } from "../repositories/inMemoryWalkRepository";
import { WalkService } from "../services/walk/walkService";

const controller = new WalkController(
  new WalkService(sharedWalkRepository, new InMemoryMediaStorageRepository(), undefined, new InMemoryPairRepository()),
);

export async function handler(event: CreateWalkControllerInput): Promise<CreateWalkControllerOutput> {
  return controller.createWalk(event);
}
