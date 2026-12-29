import type { TravelChallengeRepository } from "../../repositories/travelChallengeRepository";
import { runListTravelChallengesFlow } from "./flow/listTravelChallengesFlow";
import type { ListTravelChallengesInput, ListTravelChallengesOutput } from "./models";

export class TravelChallengeService {
  constructor(private readonly repository: TravelChallengeRepository) {}

  async listTravelChallenges(input: ListTravelChallengesInput): Promise<ListTravelChallengesOutput> {
    return runListTravelChallengesFlow(input, this.repository);
  }
}
