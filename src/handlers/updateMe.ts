import { MeController } from "../controllers/meController";
import type { UpdateMeControllerInput, UpdateMeControllerOutput } from "../controllers/models";
import { InMemoryMeRepository } from "../repositories/inMemoryMeRepository";
import { MeService } from "../services/me/meService";

const controller = new MeController(new MeService(new InMemoryMeRepository()));

export async function handler(event: UpdateMeControllerInput): Promise<UpdateMeControllerOutput> {
  return controller.updateMe(event);
}
