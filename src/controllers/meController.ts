import type { MeService } from "../services/me/meService";
import {
  toErrorResponse,
  toGetMeControllerOutput,
  toGetMeServiceInput,
  toResetMyDataControllerOutput,
  toResetMyDataServiceInput,
  toUpdateMeControllerOutput,
  toUpdateMeServiceInput,
  type GetMeControllerInput,
  type GetMeControllerOutput,
  type ResetMyDataControllerInput,
  type ResetMyDataControllerOutput,
  type UpdateMeControllerInput,
  type UpdateMeControllerOutput,
} from "./models";

export class MeController {
  constructor(private readonly service: MeService) {}

  async getMe(event: GetMeControllerInput): Promise<GetMeControllerOutput> {
    try {
      const me = await this.service.getMe(toGetMeServiceInput(event));
      return toGetMeControllerOutput(me);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }

  async updateMe(event: UpdateMeControllerInput): Promise<UpdateMeControllerOutput> {
    try {
      const me = await this.service.updateMe(toUpdateMeServiceInput(event));
      return toUpdateMeControllerOutput(me);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }

  async resetMyData(event: ResetMyDataControllerInput): Promise<ResetMyDataControllerOutput> {
    try {
      const result = await this.service.resetMyData(toResetMyDataServiceInput(event));
      return toResetMyDataControllerOutput(result);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
