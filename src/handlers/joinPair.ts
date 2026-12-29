import { PairController } from "../controllers/pairController";
import type { JoinPairControllerInput, JoinPairControllerOutput } from "../controllers/models";
import { InMemoryPairRepository } from "../repositories/inMemoryPairRepository";
import { PairService } from "../services/pair/pairService";

const controller = new PairController(new PairService(new InMemoryPairRepository()));

export async function handler(event: JoinPairControllerInput): Promise<JoinPairControllerOutput> {
  return controller.joinPair(event);
}
