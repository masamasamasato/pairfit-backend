import type { AccountDeletionService } from "../services/account/accountDeletionService";
import {
  toDeleteAccountControllerOutput,
  toDeleteAccountServiceInput,
  toErrorResponse,
  toGetAccountDeletionControllerOutput,
  toGetAccountDeletionServiceInput,
  type DeleteAccountControllerInput,
  type DeleteAccountControllerOutput,
  type GetAccountDeletionControllerInput,
  type GetAccountDeletionControllerOutput,
} from "./models";

export class AccountController {
  constructor(private readonly service: AccountDeletionService) {}

  async deleteAccount(event: DeleteAccountControllerInput): Promise<DeleteAccountControllerOutput> {
    try {
      const job = await this.service.deleteAccount(toDeleteAccountServiceInput(event));
      return toDeleteAccountControllerOutput(job);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }

  async getAccountDeletion(event: GetAccountDeletionControllerInput): Promise<GetAccountDeletionControllerOutput> {
    try {
      const job = await this.service.getAccountDeletion(toGetAccountDeletionServiceInput(event));
      return toGetAccountDeletionControllerOutput(job);
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}
