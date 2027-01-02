import type { WalkingDistanceService } from "../services/walkingDistance/walkingDistanceService";
import {
  toErrorResponse,
  toSaveWalkingDistanceControllerOutput,
  toSaveWalkingDistanceServiceInput,
  type SaveWalkingDistanceControllerInput,
  type SaveWalkingDistanceControllerOutput,
} from "./models";

export class WalkingDistanceController {
  constructor(private readonly service: WalkingDistanceService) {}

  async saveWalkingDistance(event: SaveWalkingDistanceControllerInput): Promise<SaveWalkingDistanceControllerOutput> {
    try {
      const saved = await this.service.saveWalkingDistance(toSaveWalkingDistanceServiceInput(event));
      return toSaveWalkingDistanceControllerOutput(saved);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
