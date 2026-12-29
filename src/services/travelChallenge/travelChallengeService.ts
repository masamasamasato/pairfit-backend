import type { TravelChallengeRepository } from "../../repositories/travelChallengeRepository";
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
  ) {}

  async listTravelChallenges(input: ListTravelChallengesInput): Promise<ListTravelChallengesOutput> {
    return runListTravelChallengesFlow(input, this.repository);
  }

  async selectTravelChallenge(input: SelectTravelChallengeInput): Promise<SelectTravelChallengeOutput> {
    return runSelectTravelChallengeFlow({ ...input, now: this.nowProvider().toISOString() }, this.repository);
  }
}
