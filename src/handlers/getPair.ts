import { PairController } from "../controllers/pairController";
import type { GetPairControllerInput, GetPairControllerOutput } from "../controllers/models";
import { InMemoryPairRepository } from "../repositories/inMemoryPairRepository";
import { PairService } from "../services/pair/pairService";

const controller = new PairController(new PairService(new InMemoryPairRepository()));

export async function handler(event: GetPairControllerInput): Promise<GetPairControllerOutput> {
  return controller.getPair(event);
}
