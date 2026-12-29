import { WalkController } from "../controllers/walkController";
import type { DeleteWalkControllerInput, DeleteWalkControllerOutput } from "../controllers/models";
import { InMemoryMediaStorageRepository } from "../repositories/inMemoryMediaStorageRepository";
import { InMemoryWalkRepository } from "../repositories/inMemoryWalkRepository";
import { WalkService } from "../services/walk/walkService";

const controller = new WalkController(
  new WalkService(new InMemoryWalkRepository(), new InMemoryMediaStorageRepository()),
);

export async function handler(event: DeleteWalkControllerInput): Promise<DeleteWalkControllerOutput> {
  return controller.deleteWalk(event);
}
