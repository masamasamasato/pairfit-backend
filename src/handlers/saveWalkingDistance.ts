import { WalkingDistanceController } from "../controllers/walkingDistanceController";
import type {
  SaveWalkingDistanceControllerInput,
  SaveWalkingDistanceControllerOutput,
} from "../controllers/models";
import { sharedAccountDeletionRepository } from "../repositories/inMemoryAccountDeletionRepository";
import { sharedWalkingDistanceRepository } from "../repositories/inMemoryWalkingDistanceRepository";
import { InMemoryPairRepository } from "../repositories/inMemoryPairRepository";
import { sharedWalkRepository } from "../repositories/inMemoryWalkRepository";
import { sharedTravelChallengeRepository } from "../repositories/inMemoryTravelChallengeRepository";
import { sharedWeeklyResultRepository } from "../repositories/inMemoryWeeklyResultRepository";
import { WalkingDistanceService } from "../services/walkingDistance/walkingDistanceService";

const controller = new WalkingDistanceController(new WalkingDistanceService(
  sharedWalkingDistanceRepository,
  () => new Date(),
  sharedAccountDeletionRepository,
  sharedWeeklyResultRepository,
  sharedWalkRepository,
  new InMemoryPairRepository(),
  sharedTravelChallengeRepository,
));

export async function handler(
  event: SaveWalkingDistanceControllerInput,
): Promise<SaveWalkingDistanceControllerOutput> {
  return controller.saveWalkingDistance(event);
}
