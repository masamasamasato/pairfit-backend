import { MeController } from "../controllers/meController";
import type { ResetMyDataControllerInput, ResetMyDataControllerOutput } from "../controllers/models";
import { InMemoryMeRepository } from "../repositories/inMemoryMeRepository";
import { InMemoryPairRepository } from "../repositories/inMemoryPairRepository";
import { sharedWalkRepository } from "../repositories/inMemoryWalkRepository";
import { sharedWalkingDistanceRepository } from "../repositories/inMemoryWalkingDistanceRepository";
import { sharedWeeklyResultRepository } from "../repositories/inMemoryWeeklyResultRepository";
import { MeService } from "../services/me/meService";

const controller = new MeController(new MeService(
  new InMemoryMeRepository(),
  undefined,
  sharedWalkingDistanceRepository,
  sharedWeeklyResultRepository,
  new InMemoryPairRepository(),
  sharedWalkRepository,
));

export async function handler(event: ResetMyDataControllerInput): Promise<ResetMyDataControllerOutput> {
  return controller.resetMyData(event);
}
