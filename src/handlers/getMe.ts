import { MeController } from "../controllers/meController";
import type { GetMeControllerInput, GetMeControllerOutput } from "../controllers/models";
import { InMemoryMeRepository } from "../repositories/inMemoryMeRepository";
import { MeService } from "../services/me/meService";

const controller = new MeController(new MeService(new InMemoryMeRepository()));

export async function handler(event: GetMeControllerInput): Promise<GetMeControllerOutput> {
  return controller.getMe(event);
}
