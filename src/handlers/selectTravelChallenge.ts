import { TravelChallengeController } from "../controllers/travelChallengeController";
import type { SelectTravelChallengeControllerInput, SelectTravelChallengeControllerOutput } from "../controllers/models";
import { sharedTravelChallengeRepository } from "../repositories/inMemoryTravelChallengeRepository";
import { sharedWalkRepository } from "../repositories/inMemoryWalkRepository";
import { sharedWalkingDistanceRepository } from "../repositories/inMemoryWalkingDistanceRepository";
import { TravelChallengeService } from "../services/travelChallenge/travelChallengeService";

const controller = new TravelChallengeController(
  new TravelChallengeService(
    sharedTravelChallengeRepository,
    undefined,
    sharedWalkRepository,
    sharedWalkingDistanceRepository,
  ),
);

export async function handler(
  event: SelectTravelChallengeControllerInput,
): Promise<SelectTravelChallengeControllerOutput> {
  return controller.selectTravelChallenge(event);
}
