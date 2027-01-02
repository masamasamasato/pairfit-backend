import { AccountController } from "../controllers/accountController";
import type { GetAccountDeletionControllerInput, GetAccountDeletionControllerOutput } from "../controllers/models";
import { sharedAccountDeletionRepository } from "../repositories/inMemoryAccountDeletionRepository";
import { sharedAppleAuthRepository } from "../repositories/inMemoryAppleAuthRepository";
import { InMemoryMeRepository } from "../repositories/inMemoryMeRepository";
import { InMemoryPairRepository } from "../repositories/inMemoryPairRepository";
import { sharedCognitoJwtRepository } from "../repositories/cognitoJwksRepository";
import { InMemorySpotRepository } from "../repositories/inMemorySpotRepository";
import { sharedWalkingDistanceRepository } from "../repositories/inMemoryWalkingDistanceRepository";
import { sharedWeeklyResultRepository } from "../repositories/inMemoryWeeklyResultRepository";
import { AccountDeletionService } from "../services/account/accountDeletionService";

const controller = new AccountController(
  new AccountDeletionService(
    sharedAccountDeletionRepository,
    sharedAppleAuthRepository,
    new InMemoryMeRepository(),
    new InMemoryPairRepository(),
    new InMemorySpotRepository(),
    sharedWalkingDistanceRepository,
    sharedWeeklyResultRepository,
    sharedCognitoJwtRepository,
  ),
);

export async function handler(event: GetAccountDeletionControllerInput): Promise<GetAccountDeletionControllerOutput> {
  return controller.getAccountDeletion(event);
}
