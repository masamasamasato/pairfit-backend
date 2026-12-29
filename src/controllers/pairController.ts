import type { PairService } from "../services/pair/pairService";
import {
  toCreatePairInviteControllerOutput,
  toCreatePairInviteServiceInput,
  toDeletePairControllerOutput,
  toDeletePairServiceInput,
  toErrorResponse,
  toGetPairControllerOutput,
  toGetPairServiceInput,
  toJoinPairControllerOutput,
  toJoinPairServiceInput,
  type CreatePairInviteControllerInput,
  type CreatePairInviteControllerOutput,
  type DeletePairControllerInput,
  type DeletePairControllerOutput,
  type GetPairControllerInput,
  type GetPairControllerOutput,
  type JoinPairControllerInput,
  type JoinPairControllerOutput,
} from "./models";

export class PairController {
  constructor(private readonly service: PairService) {}

  async getPair(event: GetPairControllerInput): Promise<GetPairControllerOutput> {
    try {
      const pair = await this.service.getPair(toGetPairServiceInput(event));
      return toGetPairControllerOutput(pair);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }

  async deletePair(event: DeletePairControllerInput): Promise<DeletePairControllerOutput> {
    try {
      const result = await this.service.deletePair(toDeletePairServiceInput(event));
      return toDeletePairControllerOutput(result);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }

  async createPairInvite(event: CreatePairInviteControllerInput): Promise<CreatePairInviteControllerOutput> {
    try {
      const invite = await this.service.createPairInvite(toCreatePairInviteServiceInput(event));
      return toCreatePairInviteControllerOutput(invite);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }

  async joinPair(event: JoinPairControllerInput): Promise<JoinPairControllerOutput> {
    try {
      const pair = await this.service.joinPair(toJoinPairServiceInput(event));
      return toJoinPairControllerOutput(pair);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
