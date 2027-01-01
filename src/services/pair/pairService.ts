import { randomUUID } from "node:crypto";
import { PAIR_ID_PREFIX } from "../../constants";
import type { PairRepository } from "../../repositories/pairRepository";
import type { WeeklyResultRepository } from "../../repositories/weeklyResultRepository";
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
    private readonly weeklyResultRepository?: WeeklyResultRepository,
  ) {}

  async getPair(input: GetPairInput): Promise<GetPairOutput> {
    return runGetPairFlow(input, this.repository);
  }

  async deletePair(input: DeletePairInput): Promise<DeletePairOutput> {
    return runDeletePairFlow(input, this.repository, this.weeklyResultRepository, this.nowProvider());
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
    return runJoinPairFlow({ ...input, now: this.nowProvider() }, this.repository, this.weeklyResultRepository);
  }
}
