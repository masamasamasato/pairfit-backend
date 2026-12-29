import type { WalkService } from "../services/walk/walkService";
import {
  toCreateWalkControllerOutput,
  toCreateWalkServiceInput,
  toErrorResponse,
  toListWalksControllerOutput,
  toListWalksServiceInput,
  type ListWalksControllerInput,
  type CreateWalkControllerInput,
  type CreateWalkControllerOutput,
  type ListWalksControllerOutput,
} from "./models";

export class WalkController {
  constructor(private readonly service: WalkService) {}

  async listWalks(event: ListWalksControllerInput): Promise<ListWalksControllerOutput> {
    try {
      const result = await this.service.listWalks(toListWalksServiceInput(event));
      return toListWalksControllerOutput(result);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }

  async createWalk(event: CreateWalkControllerInput): Promise<CreateWalkControllerOutput> {
    try {
      const detail = await this.service.createWalk(toCreateWalkServiceInput(event));
      return toCreateWalkControllerOutput(detail);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
