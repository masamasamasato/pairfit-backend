import { randomUUID } from "node:crypto";
import { WALK_ID_PREFIX } from "../../constants";
import type { MediaStorageRepository } from "../../repositories/mediaStorageRepository";
import { sharedAccountDeletionRepository } from "../../repositories/inMemoryAccountDeletionRepository";
import { sharedWalkingDistanceRepository } from "../../repositories/inMemoryWalkingDistanceRepository";
import { sharedWeeklyResultRepository } from "../../repositories/inMemoryWeeklyResultRepository";
import type { PairRepository } from "../../repositories/pairRepository";
import type { WalkRepository } from "../../repositories/walkRepository";
import type { TravelChallengeRepository } from "../../repositories/travelChallengeRepository";
import { sharedTravelChallengeRepository } from "../../repositories/inMemoryTravelChallengeRepository";
import { runCreateWalkFlow } from "./flow/createWalkFlow";
import { runDeleteWalkFlow } from "./flow/deleteWalkFlow";
import { runGetWalkFlow } from "./flow/getWalkFlow";
import { runListWalksFlow } from "./flow/listWalksFlow";
import type { CreateWalkInput, CreateWalkOutput, DeleteWalkInput, DeleteWalkOutput, GetWalkInput, GetWalkOutput, ListWalksInput, ListWalksOutput } from "./models";

export class WalkService {
  constructor(
    private readonly repository: WalkRepository,
    private readonly mediaStorage: MediaStorageRepository,
    private readonly walkIdFactory: () => string = () => `${WALK_ID_PREFIX}${randomUUID().replace(/-/g, "").slice(0, 10)}`,
    private readonly pairRepository?: PairRepository,
    private readonly nowProvider: () => Date = () => new Date(),
    private readonly weeklyResultRepository = sharedWeeklyResultRepository,
    private readonly walkingDistanceRepository = sharedWalkingDistanceRepository,
    private readonly deletionRepository = sharedAccountDeletionRepository,
    private readonly travelChallengeRepository: TravelChallengeRepository = sharedTravelChallengeRepository,
  ) {}

  async listWalks(input: ListWalksInput): Promise<ListWalksOutput> {
    return runListWalksFlow(input, this.repository, this.mediaStorage);
  }

  async createWalk(input: CreateWalkInput): Promise<CreateWalkOutput> {
    return runCreateWalkFlow(
      { ...input, walkIdFactory: this.walkIdFactory },
      this.repository,
      this.mediaStorage,
      this.deletionRepository,
      this.weeklyResultRepository,
      this.walkingDistanceRepository,
      this.pairRepository,
      this.nowProvider(),
      this.travelChallengeRepository,
    );
  }

  async getWalk(input: GetWalkInput): Promise<GetWalkOutput> {
    return runGetWalkFlow(input, this.repository, this.mediaStorage);
  }

  async deleteWalk(input: DeleteWalkInput): Promise<DeleteWalkOutput> {
    return runDeleteWalkFlow(
      input,
      this.repository,
      this.deletionRepository,
      this.weeklyResultRepository,
      this.walkingDistanceRepository,
      this.pairRepository,
      this.nowProvider(),
      this.travelChallengeRepository,
    );
  }
}
