import type { SpotService } from "../services/spot/spotService";
import {
  toCreateSpotControllerOutput,
  toCreateSpotServiceInput,
  toDeleteSpotControllerOutput,
  toDeleteSpotServiceInput,
  toErrorResponse,
  toListSpotsControllerOutput,
  toListSpotsServiceInput,
  toUpdateSpotControllerOutput,
  toUpdateSpotServiceInput,
  type ListSpotsControllerInput,
  type CreateSpotControllerInput,
  type CreateSpotControllerOutput,
  type DeleteSpotControllerInput,
  type DeleteSpotControllerOutput,
  type ListSpotsControllerOutput,
  type UpdateSpotControllerInput,
  type UpdateSpotControllerOutput,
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

  async updateSpot(event: UpdateSpotControllerInput): Promise<UpdateSpotControllerOutput> {
    try {
      const spot = await this.service.updateSpot(toUpdateSpotServiceInput(event));
      return toUpdateSpotControllerOutput(spot);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }

  async deleteSpot(event: DeleteSpotControllerInput): Promise<DeleteSpotControllerOutput> {
    try {
      await this.service.deleteSpot(toDeleteSpotServiceInput(event));
      return toDeleteSpotControllerOutput();
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
