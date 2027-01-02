import { WalkingDistanceController } from "../../src/controllers/walkingDistanceController";
import { InMemoryAccountDeletionRepository, type InMemoryAccountDeletionSeed } from "../../src/repositories/inMemoryAccountDeletionRepository";
import { InMemoryWalkingDistanceRepository, type InMemoryWalkingDistanceSeed } from "../../src/repositories/inMemoryWalkingDistanceRepository";
import { InMemoryWalkRepository, type InMemoryWalkSeed } from "../../src/repositories/inMemoryWalkRepository";
import { InMemoryTravelChallengeRepository, type InMemoryTravelSeed } from "../../src/repositories/inMemoryTravelChallengeRepository";
import { InMemoryPairRepository } from "../../src/repositories/inMemoryPairRepository";
import { InMemoryWeeklyResultRepository, type InMemoryWeeklyResultSeed } from "../../src/repositories/inMemoryWeeklyResultRepository";
import { WalkingDistanceService } from "../../src/services/walkingDistance/walkingDistanceService";

export const FIXED_WALKING_NOW = new Date("2026-12-28T09:00:00+09:00");

export interface WalkingDistanceRequestInput {
  userId?: unknown;
  recordedDate?: string;
  body?: unknown;
  rawBody?: string;
  seed?: InMemoryWalkingDistanceSeed;
  deletionSeed?: InMemoryAccountDeletionSeed;
  now?: Date;
  weeklySeed?: InMemoryWeeklyResultSeed;
  walkSeed?: InMemoryWalkSeed;
  pairCreatedAt?: string;
  travelSeed?: InMemoryTravelSeed;
}

export async function requestSaveWalkingDistance(input: WalkingDistanceRequestInput = {}) {
  const repository = new InMemoryWalkingDistanceRepository(input.seed);
  const deletionRepository = new InMemoryAccountDeletionRepository(input.deletionSeed);
  const weeklyResultRepository = new InMemoryWeeklyResultRepository(input.weeklySeed);
  const walkRepository = new InMemoryWalkRepository(input.walkSeed ?? {
    listUsers: [{ userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" }],
    mapWalkSessionsByUserId: {},
  });
  const travelChallengeRepository = new InMemoryTravelChallengeRepository(input.travelSeed ?? {
    listUsers: [{ userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" }],
    mapTravelStatesByScopeId: {
      pair_01: [{
        scopeId: "pair_01",
        courseId: "kanto",
        status: "in_progress",
        displayed: true,
        startedAt: "2026-12-01T00:00:00+09:00",
        mapDistanceKmByUserId: {},
      }],
    },
  });
  const pairRepository = new InMemoryPairRepository({
    listUsers: [
      { userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
      { userId: "usr_partner", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
    ],
    listPairs: [{
      pairId: "pair_01",
      userAId: "usr_me",
      userBId: "usr_partner",
      inviteCode: null,
      expiresAt: null,
      createdAt: input.pairCreatedAt ?? "2026-12-01T00:00:00.000Z",
    }],
  });
  const controller = new WalkingDistanceController(
    new WalkingDistanceService(
      repository,
      () => input.now ?? FIXED_WALKING_NOW,
      deletionRepository,
      weeklyResultRepository,
      walkRepository,
      pairRepository,
      travelChallengeRepository,
    ),
  );
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    pathParameters: input.recordedDate !== undefined ? { recorded_date: input.recordedDate } : { recorded_date: "2026-12-28" },
    body: input.rawBody ?? (input.body !== undefined ? JSON.stringify(input.body) : undefined),
  } as unknown as Parameters<WalkingDistanceController["saveWalkingDistance"]>[0];
  const response = await controller.saveWalkingDistance(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository, weeklyResultRepository, travelChallengeRepository };
}
