import { TravelChallengeController } from "../controllers/travelChallengeController";
import type { SelectTravelChallengeControllerInput, SelectTravelChallengeControllerOutput } from "../controllers/models";
import { InMemoryTravelChallengeRepository } from "../repositories/inMemoryTravelChallengeRepository";
import { TravelChallengeService } from "../services/travelChallenge/travelChallengeService";

const controller = new TravelChallengeController(
  new TravelChallengeService(new InMemoryTravelChallengeRepository()),
);

export async function handler(
  event: SelectTravelChallengeControllerInput,
): Promise<SelectTravelChallengeControllerOutput> {
  return controller.selectTravelChallenge(event);
}
