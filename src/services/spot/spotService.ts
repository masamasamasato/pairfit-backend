import { randomUUID } from "node:crypto";
import { SPOT_ID_PREFIX } from "../../constants";
import type { MediaStorageRepository } from "../../repositories/mediaStorageRepository";
import type { SpotRepository } from "../../repositories/spotRepository";
import { runCreateSpotFlow } from "./flow/createSpotFlow";
import { runDeleteSpotFlow } from "./flow/deleteSpotFlow";
import { runListSpotsFlow } from "./flow/listSpotsFlow";
import { runUpdateSpotFlow } from "./flow/updateSpotFlow";
import type { CreateSpotInput, CreateSpotOutput, DeleteSpotInput, DeleteSpotOutput, ListSpotsInput, ListSpotsOutput, UpdateSpotInput, UpdateSpotOutput } from "./models";

export class SpotService {
  constructor(
    private readonly repository: SpotRepository,
    private readonly mediaStorage: MediaStorageRepository,
    private readonly nowProvider: () => Date = () => new Date(),
    private readonly spotIdFactory: () => string = () => `${SPOT_ID_PREFIX}${randomUUID().replace(/-/g, "").slice(0, 10)}`,
  ) {}

  async listSpots(input: ListSpotsInput): Promise<ListSpotsOutput> {
    return runListSpotsFlow(input, this.repository, this.mediaStorage);
  }

  async createSpot(input: CreateSpotInput): Promise<CreateSpotOutput> {
    return runCreateSpotFlow(
      { ...input, now: this.nowProvider().toISOString(), spotIdFactory: this.spotIdFactory },
      this.repository,
      this.mediaStorage,
    );
  }

  async updateSpot(input: UpdateSpotInput): Promise<UpdateSpotOutput> {
    return runUpdateSpotFlow(input, this.repository, this.mediaStorage);
  }

  async deleteSpot(input: DeleteSpotInput): Promise<DeleteSpotOutput> {
    return runDeleteSpotFlow(input, this.repository);
  }
}
