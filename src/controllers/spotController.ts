import type { SpotService } from "../services/spot/spotService";
import {
  toErrorResponse,
  toListSpotsControllerOutput,
  toListSpotsServiceInput,
  type ListSpotsControllerInput,
  type ListSpotsControllerOutput,
} from "./models";

export class SpotController {
  constructor(private readonly service: SpotService) {}

  async listSpots(event: ListSpotsControllerInput): Promise<ListSpotsControllerOutput> {
    try {
      const result = await this.service.listSpots(toListSpotsServiceInput(event));
      return toListSpotsControllerOutput(result);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
