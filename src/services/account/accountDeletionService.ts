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
import type { CognitoJwtRepository } from "../../repositories/cognitoJwtRepository";
import { sharedCognitoJwtRepository } from "../../repositories/cognitoJwksRepository";
import type { SpotRepository } from "../../repositories/spotRepository";
import type { WalkingDistanceRepository } from "../../repositories/walkingDistanceRepository";
import { sharedWalkingDistanceRepository } from "../../repositories/inMemoryWalkingDistanceRepository";
import type { WeeklyResultRepository } from "../../repositories/weeklyResultRepository";
import { sharedWeeklyResultRepository } from "../../repositories/inMemoryWeeklyResultRepository";
import type { WalkRepository } from "../../repositories/walkRepository";
import { sharedWalkRepository } from "../../repositories/inMemoryWalkRepository";
import { ServiceError } from "../../errors/errorDefinitions";
import { isReceiptExpired } from "./logic/accountDeletionLogic";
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
    private readonly walkingDistanceRepository: WalkingDistanceRepository = sharedWalkingDistanceRepository,
    private readonly weeklyResultRepository: WeeklyResultRepository = sharedWeeklyResultRepository,
    private readonly jwtRepository: CognitoJwtRepository = sharedCognitoJwtRepository,
    private readonly nowProvider: () => Date = () => new Date(),
    private readonly deletionIdFactory: () => string = () => `${DELETION_ID_PREFIX}${randomBytes(DELETION_SECRET_BYTES).toString("hex")}`,
    private readonly deletionReceiptFactory: () => string = () => `${DELETION_RECEIPT_PREFIX}${randomBytes(DELETION_SECRET_BYTES).toString("base64url")}`,
    private readonly walkRepository: WalkRepository = sharedWalkRepository,
  ) {}

  async deleteAccount(input: DeleteAccountInput): Promise<DeleteAccountOutput> {
    const userId = await resolveVerifiedUserId(
      input.authorization,
      input.userId,
      this.jwtRepository,
      this.deletionRepository,
      this.nowProvider(),
    );
    return runDeleteAccountFlow(
      {
        ...input,
        userId,
        now: this.nowProvider().toISOString(),
        deletionIdFactory: this.deletionIdFactory,
        deletionReceiptFactory: this.deletionReceiptFactory,
      },
      this.deletionRepository,
      this.appleAuthRepository,
      this.meRepository,
      this.pairRepository,
      this.spotRepository,
      this.walkingDistanceRepository,
      this.weeklyResultRepository,
      this.walkRepository,
    );
  }

  async getAccountDeletion(input: GetAccountDeletionInput): Promise<GetAccountDeletionOutput> {
    const userId = input.hasDeletionReceipt
      ? input.userId
      : await resolveVerifiedUserId(
        input.authorization,
        input.userId,
        this.jwtRepository,
        this.deletionRepository,
        this.nowProvider(),
      );
    return runGetAccountDeletionFlow(
      { ...input, userId, now: this.nowProvider().toISOString() },
      this.deletionRepository,
      this.meRepository,
    );
  }
}

async function resolveVerifiedUserId(
  authorization: unknown,
  fallbackUserId: unknown,
  jwtRepository: CognitoJwtRepository,
  deletionRepository: AccountDeletionRepository,
  now: Date,
): Promise<unknown> {
  if (typeof authorization !== "string" || authorization.length === 0) {
    return fallbackUserId;
  }
  const token = authorization.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : authorization;
  const verified = await jwtRepository.verifyJwt({ token, now });
  if (!verified) {
    throw new ServiceError("UNAUTHORIZED");
  }
  if (verified.expired) {
    const deleted = await deletionRepository.findDeletedAccount({ userId: verified.userId });
    if (deleted && !isReceiptExpired({ completedAt: deleted.completedAt, now: now.toISOString() })) {
      throw new ServiceError("ACCOUNT_DELETED");
    }
    throw new ServiceError("UNAUTHORIZED");
  }
  return verified.userId;
}
