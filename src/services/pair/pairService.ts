import { randomUUID } from "node:crypto";
import { PAIR_ID_PREFIX } from "../../constants";
import type { PairRepository } from "../../repositories/pairRepository";
import type { WalkRepository } from "../../repositories/walkRepository";
import type { WalkingDistanceRepository } from "../../repositories/walkingDistanceRepository";
import type { WeeklyResultRepository } from "../../repositories/weeklyResultRepository";
import { sharedWalkRepository } from "../../repositories/inMemoryWalkRepository";
import { sharedWalkingDistanceRepository } from "../../repositories/inMemoryWalkingDistanceRepository";
import { sharedWeeklyResultRepository } from "../../repositories/inMemoryWeeklyResultRepository";
import { runCreatePairInviteFlow } from "./flow/createPairInviteFlow";
import { runDeletePairFlow } from "./flow/deletePairFlow";
import { runGetPairFlow } from "./flow/getPairFlow";
import { runJoinPairFlow } from "./flow/joinPairFlow";
import { generateInviteCode } from "./logic/pairLogic";
import type {
  CreatePairInviteInput,
  CreatePairInviteOutput,
  DeletePairInput,
  DeletePairOutput,
  GetPairInput,
  GetPairOutput,
  JoinPairInput,
  JoinPairOutput,
} from "./models";

export class PairService {
  constructor(
    private readonly repository: PairRepository,
    private readonly nowProvider: () => Date = () => new Date(),
    private readonly inviteCodeFactory: () => string = () => generateInviteCode(),
    private readonly pairIdFactory: () => string = () => `${PAIR_ID_PREFIX}${randomUUID().replace(/-/g, "").slice(0, 10)}`,
    private readonly weeklyResultRepository: WeeklyResultRepository = sharedWeeklyResultRepository,
    private readonly walkRepository: WalkRepository = sharedWalkRepository,
    private readonly walkingDistanceRepository: WalkingDistanceRepository = sharedWalkingDistanceRepository,
  ) {}

  async getPair(input: GetPairInput): Promise<GetPairOutput> {
    return runGetPairFlow(input, this.repository);
  }

  async deletePair(input: DeletePairInput): Promise<DeletePairOutput> {
    return runDeletePairFlow(
      { ...input, now: this.nowProvider() },
      this.repository,
      undefined,
      this.weeklyResultRepository,
      this.walkRepository,
      this.walkingDistanceRepository,
    );
  }

  async createPairInvite(input: CreatePairInviteInput): Promise<CreatePairInviteOutput> {
    return runCreatePairInviteFlow(
      {
        ...input,
        now: this.nowProvider(),
        inviteCodeFactory: this.inviteCodeFactory,
        pairIdFactory: this.pairIdFactory,
      },
      this.repository,
    );
  }

  async joinPair(input: JoinPairInput): Promise<JoinPairOutput> {
    return runJoinPairFlow(
      { ...input, now: this.nowProvider() },
      this.repository,
      undefined,
      this.weeklyResultRepository,
      this.walkRepository,
      this.walkingDistanceRepository,
    );
  }
}
