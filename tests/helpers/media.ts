import { MediaController } from "../../src/controllers/mediaController";
import { InMemoryAccountDeletionRepository } from "../../src/repositories/inMemoryAccountDeletionRepository";
import { InMemoryMediaStorageRepository } from "../../src/repositories/inMemoryMediaStorageRepository";
import { InMemorySpotRepository, type InMemorySpotSeed } from "../../src/repositories/inMemorySpotRepository";
import { MediaService } from "../../src/services/media/mediaService";
import { createSpotSeed } from "./spot";

export interface MediaRequestInput {
  userId?: unknown;
  body?: unknown;
  rawBody?: string;
  seed?: InMemorySpotSeed;
}

export async function requestCreatePresignedUpload(input: MediaRequestInput = {}) {
  const spotRepository = new InMemorySpotRepository(input.seed ?? createSpotSeed());
  const mediaStorage = new InMemoryMediaStorageRepository("https://cdn.example.com", "https://upload.example.com");
  const deletionRepository = new InMemoryAccountDeletionRepository();
  const controller = new MediaController(new MediaService(spotRepository, mediaStorage, () => "file01", deletionRepository));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    body: input.rawBody ?? (input.body !== undefined ? JSON.stringify(input.body) : undefined),
  } as Parameters<MediaController["createPresignedUpload"]>[0];
  const response = await controller.createPresignedUpload(event);
  return { status: response.statusCode, body: JSON.parse(response.body), deletionRepository };
}
