import { AccountController } from "../controllers/accountController";
import type { DeleteAccountControllerInput, DeleteAccountControllerOutput } from "../controllers/models";
import { sharedAccountDeletionRepository } from "../repositories/inMemoryAccountDeletionRepository";
import { sharedAppleAuthRepository } from "../repositories/inMemoryAppleAuthRepository";
import { InMemoryMeRepository } from "../repositories/inMemoryMeRepository";
import { InMemoryPairRepository } from "../repositories/inMemoryPairRepository";
import { sharedCognitoJwtRepository } from "../repositories/cognitoJwksRepository";
import { InMemorySpotRepository } from "../repositories/inMemorySpotRepository";
import { sharedWalkingDistanceRepository } from "../repositories/inMemoryWalkingDistanceRepository";
import { sharedWeeklyResultRepository } from "../repositories/inMemoryWeeklyResultRepository";
import { sharedWalkRepository } from "../repositories/inMemoryWalkRepository";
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
    undefined,
    undefined,
    undefined,
    sharedWalkRepository,
  ),
);

export async function handler(event: DeleteAccountControllerInput): Promise<DeleteAccountControllerOutput> {
  return controller.deleteAccount(event);
}
