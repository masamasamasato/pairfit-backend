import type { MediaStorageRepository } from "../../repositories/mediaStorageRepository";
import type { WalkRepository } from "../../repositories/walkRepository";
import { runListWalksFlow } from "./flow/listWalksFlow";
import type { ListWalksInput, ListWalksOutput } from "./models";

export class WalkService {
  constructor(
    private readonly repository: WalkRepository,
    private readonly mediaStorage: MediaStorageRepository,
  ) {}

  async listWalks(input: ListWalksInput): Promise<ListWalksOutput> {
    return runListWalksFlow(input, this.repository, this.mediaStorage);
  }
}
