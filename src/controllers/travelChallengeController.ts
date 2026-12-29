import type { TravelChallengeService } from "../services/travelChallenge/travelChallengeService";
import {
  toErrorResponse,
  toListTravelChallengesControllerOutput,
  toListTravelChallengesServiceInput,
  toSelectTravelChallengeControllerOutput,
  toSelectTravelChallengeServiceInput,
  type ListTravelChallengesControllerInput,
  type ListTravelChallengesControllerOutput,
  type SelectTravelChallengeControllerInput,
  type SelectTravelChallengeControllerOutput,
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

  async selectTravelChallenge(
    event: SelectTravelChallengeControllerInput,
  ): Promise<SelectTravelChallengeControllerOutput> {
    try {
      const course = await this.service.selectTravelChallenge(toSelectTravelChallengeServiceInput(event));
      return toSelectTravelChallengeControllerOutput(course);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
