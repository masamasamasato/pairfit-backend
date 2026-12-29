import type { SpotService } from "../services/spot/spotService";
import {
  toCreateSpotControllerOutput,
  toCreateSpotServiceInput,
  toErrorResponse,
  toListSpotsControllerOutput,
  toListSpotsServiceInput,
  type ListSpotsControllerInput,
  type CreateSpotControllerInput,
  type CreateSpotControllerOutput,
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

  async createSpot(event: CreateSpotControllerInput): Promise<CreateSpotControllerOutput> {
    try {
      const spot = await this.service.createSpot(toCreateSpotServiceInput(event));
      return toCreateSpotControllerOutput(spot);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
