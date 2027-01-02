import type { HomeRepository } from "../../repositories/homeRepository";
import type { WalkingDistanceRepository } from "../../repositories/walkingDistanceRepository";
import { sharedAccountDeletionRepository } from "../../repositories/inMemoryAccountDeletionRepository";
import { sharedWalkingDistanceRepository } from "../../repositories/inMemoryWalkingDistanceRepository";
import type { PairRepository } from "../../repositories/pairRepository";
import type { WalkRepository } from "../../repositories/walkRepository";
import type { WeeklyResultRepository } from "../../repositories/weeklyResultRepository";
import { getHomeSummaryFlow } from "./flow/getHomeSummaryFlow";
import { todayInJst } from "./logic/periodDiffLogic";
import type { GetHomeSummaryInput, GetHomeSummaryOutput } from "./models";

export interface HomeWeeklyDeps {
  weeklyResultRepository: WeeklyResultRepository;
  pairRepository: PairRepository;
  walkRepository: WalkRepository;
  walkingDistanceRepository?: WalkingDistanceRepository;
  nowProvider?: () => Date;
}

export class HomeSummaryService {
  constructor(
    private readonly repository: HomeRepository,
    private readonly today: () => string = todayInJst,
    private readonly weeklyDeps?: HomeWeeklyDeps,
    private readonly walkingDistanceRepository: WalkingDistanceRepository = sharedWalkingDistanceRepository,
  ) {}

  async getHomeSummary(homeInput: GetHomeSummaryInput): Promise<GetHomeSummaryOutput> {
    const now = this.weeklyDeps?.nowProvider?.() ?? new Date();
    return getHomeSummaryFlow(
      this.repository,
      { ...homeInput, today: this.today() },
      sharedAccountDeletionRepository,
      this.weeklyDeps?.walkingDistanceRepository ?? this.walkingDistanceRepository,
      this.weeklyDeps
        ? {
            now,
            weeklyResultRepository: this.weeklyDeps.weeklyResultRepository,
            pairRepository: this.weeklyDeps.pairRepository,
            walkRepository: this.weeklyDeps.walkRepository,
          }
        : undefined,
    );
  }
}
