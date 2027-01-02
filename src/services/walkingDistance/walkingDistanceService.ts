import type { AccountDeletionRepository } from "../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../repositories/inMemoryAccountDeletionRepository";
import type { WalkingDistanceRepository } from "../../repositories/walkingDistanceRepository";
import type { PairRepository } from "../../repositories/pairRepository";
import type { WalkRepository } from "../../repositories/walkRepository";
import type { TravelChallengeRepository } from "../../repositories/travelChallengeRepository";
import { sharedTravelChallengeRepository } from "../../repositories/inMemoryTravelChallengeRepository";
import type { WeeklyResultRepository } from "../../repositories/weeklyResultRepository";
import { sharedWeeklyResultRepository } from "../../repositories/inMemoryWeeklyResultRepository";
import { todayInJst } from "../home/logic/periodDiffLogic";
import { runSaveWalkingDistanceFlow } from "./flow/saveWalkingDistanceFlow";
import type { SaveWalkingDistanceInput, SaveWalkingDistanceOutput } from "./models";

export class WalkingDistanceService {
  constructor(
    private readonly repository: WalkingDistanceRepository,
    private readonly nowProvider: () => Date = () => new Date(),
    private readonly deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
    private readonly weeklyResultRepository: WeeklyResultRepository = sharedWeeklyResultRepository,
    private readonly walkRepository?: WalkRepository,
    private readonly pairRepository?: PairRepository,
    private readonly travelChallengeRepository: TravelChallengeRepository = sharedTravelChallengeRepository,
  ) {}

  async saveWalkingDistance(input: SaveWalkingDistanceInput): Promise<SaveWalkingDistanceOutput> {
    const now = this.nowProvider();
    return runSaveWalkingDistanceFlow(
      { ...input, now: now.toISOString(), today: todayInJst({ now }) },
      this.repository,
      this.deletionRepository,
      this.weeklyResultRepository,
      this.walkRepository,
      this.pairRepository,
      this.travelChallengeRepository,
    );
  }
}
