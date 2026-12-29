import type { MediaStorageRepository } from "../../repositories/mediaStorageRepository";
import type { SpotRepository } from "../../repositories/spotRepository";
import { runListSpotsFlow } from "./flow/listSpotsFlow";
import type { ListSpotsInput, ListSpotsOutput } from "./models";

export class SpotService {
  constructor(
    private readonly repository: SpotRepository,
    private readonly mediaStorage: MediaStorageRepository,
  ) {}

  async listSpots(input: ListSpotsInput): Promise<ListSpotsOutput> {
    return runListSpotsFlow(input, this.repository, this.mediaStorage);
  }
}
