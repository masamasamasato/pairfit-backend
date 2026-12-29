import { TravelChallengeController } from "../controllers/travelChallengeController";
import type { ListTravelChallengesControllerInput, ListTravelChallengesControllerOutput } from "../controllers/models";
import { InMemoryTravelChallengeRepository } from "../repositories/inMemoryTravelChallengeRepository";
import { TravelChallengeService } from "../services/travelChallenge/travelChallengeService";

const controller = new TravelChallengeController(
  new TravelChallengeService(new InMemoryTravelChallengeRepository()),
);

export async function handler(
  event: ListTravelChallengesControllerInput,
): Promise<ListTravelChallengesControllerOutput> {
  return controller.listTravelChallenges(event);
}
