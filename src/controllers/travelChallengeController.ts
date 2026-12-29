import type { TravelChallengeService } from "../services/travelChallenge/travelChallengeService";
import {
  toErrorResponse,
  toListTravelChallengesControllerOutput,
  toListTravelChallengesServiceInput,
  type ListTravelChallengesControllerInput,
  type ListTravelChallengesControllerOutput,
} from "./models";

export class TravelChallengeController {
  constructor(private readonly service: TravelChallengeService) {}

  async listTravelChallenges(
    event: ListTravelChallengesControllerInput,
  ): Promise<ListTravelChallengesControllerOutput> {
    try {
      const result = await this.service.listTravelChallenges(toListTravelChallengesServiceInput(event));
      return toListTravelChallengesControllerOutput(result);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
