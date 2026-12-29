import type { WalkService } from "../services/walk/walkService";
import {
  toErrorResponse,
  toListWalksControllerOutput,
  toListWalksServiceInput,
  type ListWalksControllerInput,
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
}
