import type { TravelChallengeRepository } from "../../repositories/travelChallengeRepository";
import type { WalkRepository } from "../../repositories/walkRepository";
import type { WalkingDistanceRepository } from "../../repositories/walkingDistanceRepository";
import { sharedWalkRepository } from "../../repositories/inMemoryWalkRepository";
import { sharedWalkingDistanceRepository } from "../../repositories/inMemoryWalkingDistanceRepository";
import { runListTravelChallengesFlow } from "./flow/listTravelChallengesFlow";
import { runSelectTravelChallengeFlow } from "./flow/selectTravelChallengeFlow";
import type {
  ListTravelChallengesInput,
  ListTravelChallengesOutput,
  SelectTravelChallengeInput,
  SelectTravelChallengeOutput,
} from "./models";

export class TravelChallengeService {
  constructor(
    private readonly repository: TravelChallengeRepository,
    private readonly nowProvider: () => Date = () => new Date(),
    private readonly walkRepository: WalkRepository = sharedWalkRepository,
    private readonly walkingDistanceRepository: WalkingDistanceRepository = sharedWalkingDistanceRepository,
  ) {}

  async listTravelChallenges(input: ListTravelChallengesInput): Promise<ListTravelChallengesOutput> {
    return runListTravelChallengesFlow(input, this.repository, this.walkRepository, this.walkingDistanceRepository);
  }

  async selectTravelChallenge(input: SelectTravelChallengeInput): Promise<SelectTravelChallengeOutput> {
    return runSelectTravelChallengeFlow(
      { ...input, now: this.nowProvider().toISOString() },
      this.repository,
      undefined,
      this.walkRepository,
      this.walkingDistanceRepository,
    );
  }
}
