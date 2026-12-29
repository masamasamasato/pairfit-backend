import type { WalkService } from "../services/walk/walkService";
import {
  toCreateWalkControllerOutput,
  toCreateWalkServiceInput,
  toDeleteWalkControllerOutput,
  toDeleteWalkServiceInput,
  toErrorResponse,
  toGetWalkControllerOutput,
  toGetWalkServiceInput,
  toListWalksControllerOutput,
  toListWalksServiceInput,
  type ListWalksControllerInput,
  type CreateWalkControllerInput,
  type CreateWalkControllerOutput,
  type DeleteWalkControllerInput,
  type DeleteWalkControllerOutput,
  type GetWalkControllerInput,
  type GetWalkControllerOutput,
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

  async getWalk(event: GetWalkControllerInput): Promise<GetWalkControllerOutput> {
    try {
      const detail = await this.service.getWalk(toGetWalkServiceInput(event));
      return toGetWalkControllerOutput(detail);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }

  async deleteWalk(event: DeleteWalkControllerInput): Promise<DeleteWalkControllerOutput> {
    try {
      await this.service.deleteWalk(toDeleteWalkServiceInput(event));
      return toDeleteWalkControllerOutput();
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
