import { WalkingDistanceController } from "../controllers/walkingDistanceController";
import type {
  SaveWalkingDistanceControllerInput,
  SaveWalkingDistanceControllerOutput,
} from "../controllers/models";
import { sharedWalkingDistanceRepository } from "../repositories/inMemoryWalkingDistanceRepository";
import { WalkingDistanceService } from "../services/walkingDistance/walkingDistanceService";

const controller = new WalkingDistanceController(new WalkingDistanceService(sharedWalkingDistanceRepository));

export async function handler(
  event: SaveWalkingDistanceControllerInput,
): Promise<SaveWalkingDistanceControllerOutput> {
  return controller.saveWalkingDistance(event);
}
