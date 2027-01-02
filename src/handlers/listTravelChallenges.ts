import { TravelChallengeController } from "../controllers/travelChallengeController";
import type { ListTravelChallengesControllerInput, ListTravelChallengesControllerOutput } from "../controllers/models";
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
  event: ListTravelChallengesControllerInput,
): Promise<ListTravelChallengesControllerOutput> {
  return controller.listTravelChallenges(event);
}
