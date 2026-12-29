import { randomUUID } from "node:crypto";
import { WALK_ID_PREFIX } from "../../constants";
import type { MediaStorageRepository } from "../../repositories/mediaStorageRepository";
import type { WalkRepository } from "../../repositories/walkRepository";
import { runCreateWalkFlow } from "./flow/createWalkFlow";
import { runListWalksFlow } from "./flow/listWalksFlow";
import type { CreateWalkInput, CreateWalkOutput, ListWalksInput, ListWalksOutput } from "./models";

export class WalkService {
  constructor(
    private readonly repository: WalkRepository,
    private readonly mediaStorage: MediaStorageRepository,
    private readonly walkIdFactory: () => string = () => `${WALK_ID_PREFIX}${randomUUID().replace(/-/g, "").slice(0, 10)}`,
  ) {}

  async listWalks(input: ListWalksInput): Promise<ListWalksOutput> {
    return runListWalksFlow(input, this.repository, this.mediaStorage);
  }

  async createWalk(input: CreateWalkInput): Promise<CreateWalkOutput> {
    return runCreateWalkFlow({ ...input, walkIdFactory: this.walkIdFactory }, this.repository, this.mediaStorage);
  }
}
