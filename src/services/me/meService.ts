import { ISO_DATE_LENGTH, JST_OFFSET_MS } from "../../constants";
import type { MeRepository } from "../../repositories/meRepository";
import type { WalkingDistanceRepository } from "../../repositories/walkingDistanceRepository";
import { sharedWalkingDistanceRepository } from "../../repositories/inMemoryWalkingDistanceRepository";
import { sharedAccountDeletionRepository } from "../../repositories/inMemoryAccountDeletionRepository";
import { runGetMeFlow } from "./flow/getMeFlow";
import { runResetMyDataFlow } from "./flow/resetMyDataFlow";
import { runUpdateMeFlow } from "./flow/updateMeFlow";
import type {
  GetMeInput,
  GetMeOutput,
  ResetMyDataInput,
  ResetMyDataOutput,
  UpdateMeInput,
  UpdateMeOutput,
} from "./models";

export class MeService {
  constructor(
    private readonly repository: MeRepository,
    private readonly nowProvider: () => Date = () => new Date(),
    private readonly walkingDistanceRepository: WalkingDistanceRepository = sharedWalkingDistanceRepository,
  ) {}

  async getMe(input: GetMeInput): Promise<GetMeOutput> {
    return runGetMeFlow(input, this.repository);
  }

  async updateMe(input: UpdateMeInput): Promise<UpdateMeOutput> {
    const nowDate = this.nowProvider();
    const today = new Date(nowDate.getTime() + JST_OFFSET_MS).toISOString().slice(0, ISO_DATE_LENGTH);
    return runUpdateMeFlow({ ...input, today, now: nowDate.toISOString() }, this.repository);
  }

  async resetMyData(input: ResetMyDataInput): Promise<ResetMyDataOutput> {
    const now = this.nowProvider().toISOString();
    return runResetMyDataFlow(
      { ...input, now },
      this.repository,
      sharedAccountDeletionRepository,
      this.walkingDistanceRepository,
    );
  }
}
