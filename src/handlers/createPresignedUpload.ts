import { MediaController } from "../controllers/mediaController";
import type { CreatePresignedUploadControllerInput, CreatePresignedUploadControllerOutput } from "../controllers/models";
import { InMemoryMediaStorageRepository } from "../repositories/inMemoryMediaStorageRepository";
import { InMemorySpotRepository } from "../repositories/inMemorySpotRepository";
import { MediaService } from "../services/media/mediaService";

const controller = new MediaController(
  new MediaService(new InMemorySpotRepository(), new InMemoryMediaStorageRepository()),
);

export async function handler(
  event: CreatePresignedUploadControllerInput,
): Promise<CreatePresignedUploadControllerOutput> {
  return controller.createPresignedUpload(event);
}
