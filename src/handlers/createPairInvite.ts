import { PairController } from "../controllers/pairController";
import type { CreatePairInviteControllerInput, CreatePairInviteControllerOutput } from "../controllers/models";
import { InMemoryPairRepository } from "../repositories/inMemoryPairRepository";
import { PairService } from "../services/pair/pairService";

const controller = new PairController(new PairService(new InMemoryPairRepository()));

export async function handler(event: CreatePairInviteControllerInput): Promise<CreatePairInviteControllerOutput> {
  return controller.createPairInvite(event);
}
