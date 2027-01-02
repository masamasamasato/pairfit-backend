import { randomBytes } from "node:crypto";
import {
  DELETION_ID_PREFIX,
  DELETION_RECEIPT_PREFIX,
  DELETION_SECRET_BYTES,
} from "../../constants";
import type { AccountDeletionRepository } from "../../repositories/accountDeletionRepository";
import type { AppleAuthRepository } from "../../repositories/appleAuthRepository";
import type { MeRepository } from "../../repositories/meRepository";
import type { PairRepository } from "../../repositories/pairRepository";
import type { SpotRepository } from "../../repositories/spotRepository";
import { runDeleteAccountFlow } from "./flow/deleteAccountFlow";
import { runGetAccountDeletionFlow } from "./flow/getAccountDeletionFlow";
import type {
  DeleteAccountInput,
  DeleteAccountOutput,
  GetAccountDeletionInput,
  GetAccountDeletionOutput,
} from "./models";

export class AccountDeletionService {
  constructor(
    private readonly deletionRepository: AccountDeletionRepository,
    private readonly appleAuthRepository: AppleAuthRepository,
    private readonly meRepository: MeRepository,
    private readonly pairRepository: PairRepository,
    private readonly spotRepository: SpotRepository,
    private readonly nowProvider: () => Date = () => new Date(),
    private readonly deletionIdFactory: () => string = () => `${DELETION_ID_PREFIX}${randomBytes(DELETION_SECRET_BYTES).toString("hex")}`,
    private readonly deletionReceiptFactory: () => string = () => `${DELETION_RECEIPT_PREFIX}${randomBytes(DELETION_SECRET_BYTES).toString("base64url")}`,
  ) {}

  async deleteAccount(input: DeleteAccountInput): Promise<DeleteAccountOutput> {
    return runDeleteAccountFlow(
      {
        ...input,
        now: this.nowProvider().toISOString(),
        deletionIdFactory: this.deletionIdFactory,
        deletionReceiptFactory: this.deletionReceiptFactory,
      },
      this.deletionRepository,
      this.appleAuthRepository,
      this.meRepository,
      this.pairRepository,
      this.spotRepository,
    );
  }

  async getAccountDeletion(input: GetAccountDeletionInput): Promise<GetAccountDeletionOutput> {
    return runGetAccountDeletionFlow(
      { ...input, now: this.nowProvider().toISOString() },
      this.deletionRepository,
      this.meRepository,
    );
  }
}
