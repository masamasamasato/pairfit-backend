import type { AccountDeletionRepository } from "../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../repositories/inMemoryAccountDeletionRepository";
import type { WalkingDistanceRepository } from "../../repositories/walkingDistanceRepository";
import { todayInJst } from "../home/logic/periodDiffLogic";
import { runSaveWalkingDistanceFlow } from "./flow/saveWalkingDistanceFlow";
import type { SaveWalkingDistanceInput, SaveWalkingDistanceOutput } from "./models";

export class WalkingDistanceService {
  constructor(
    private readonly repository: WalkingDistanceRepository,
    private readonly nowProvider: () => Date = () => new Date(),
    private readonly deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
  ) {}

  async saveWalkingDistance(input: SaveWalkingDistanceInput): Promise<SaveWalkingDistanceOutput> {
    const now = this.nowProvider();
    return runSaveWalkingDistanceFlow(
      { ...input, now: now.toISOString(), today: todayInJst({ now }) },
      this.repository,
      this.deletionRepository,
    );
  }
}
