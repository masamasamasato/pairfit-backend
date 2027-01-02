import { MeController } from "../../src/controllers/meController";
import { InMemoryMeRepository, type InMemoryMeSeed } from "../../src/repositories/inMemoryMeRepository";
import { InMemoryWalkingDistanceRepository, type InMemoryWalkingDistanceSeed } from "../../src/repositories/inMemoryWalkingDistanceRepository";
import { InMemoryWeeklyResultRepository, type InMemoryWeeklyResultSeed } from "../../src/repositories/inMemoryWeeklyResultRepository";
import { InMemoryPairRepository } from "../../src/repositories/inMemoryPairRepository";
import { InMemoryWalkRepository } from "../../src/repositories/inMemoryWalkRepository";
import { MeService } from "../../src/services/me/meService";

export const FIXED_NOW = new Date("2026-12-28T09:00:00+09:00");

export function createMeSeed(overrides: Partial<InMemoryMeSeed> = {}): InMemoryMeSeed {
  return {
    listUsers: [
      {
        userId: "usr_me",
        name: "まさと",
        gender: "male",
        colorCode: "#3A668C",
        area: "東京都",
        heightCm: 170,
        targetWeightKg: 60,
        pairId: "pair_01",
      },
    ],
    listPairs: [
      {
        pairId: "pair_01",
        userAId: "usr_me",
        userBId: "usr_partner",
        inviteCode: null,
        expiresAt: null,
        createdAt: "2026-12-01T09:00:00+09:00",
      },
    ],
    mapWeightLogsByUserId: {
      usr_me: [
        { recordedDate: "2026-12-20", weightKg: 66.0 },
        { recordedDate: "2026-12-28", weightKg: 65.0 },
      ],
    },
    mapWalkSessionsByUserId: {
      usr_me: [
        { walkId: "walk_1", startedAt: "2026-12-27T09:00:00+09:00", distanceM: 1800, durationSec: 1200 },
        { walkId: "walk_2", startedAt: "2026-12-28T09:00:00+09:00", distanceM: 2200, durationSec: 1500 },
      ],
    },
    mapTravelStatesByScopeId: {
      pair_01: [{
        scopeId: "pair_01",
        courseId: "kanto",
        status: "in_progress",
        displayed: true,
        startedAt: "2026-11-01T20:15:00+09:00",
        mapDistanceKmByUserId: { usr_me: 4.0, usr_partner: 3.0 },
      }],
    },
    ...overrides,
  };
}

export interface MeRequestInput {
  userId?: unknown;
  body?: unknown;
  rawBody?: string;
  seed?: InMemoryMeSeed;
  walkingSeed?: InMemoryWalkingDistanceSeed;
  weeklySeed?: InMemoryWeeklyResultSeed;
  now?: Date;
}

export async function requestGetMe(input: MeRequestInput = {}) {
  const repository = new InMemoryMeRepository(input.seed ?? createMeSeed());
  const controller = new MeController(new MeService(repository, () => input.now ?? FIXED_NOW));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
  } as Parameters<MeController["getMe"]>[0];
  const response = await controller.getMe(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}

export async function requestUpdateMe(input: MeRequestInput = {}) {
  const repository = new InMemoryMeRepository(input.seed ?? createMeSeed());
  const controller = new MeController(new MeService(repository, () => input.now ?? FIXED_NOW));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    body: input.rawBody ?? (input.body !== undefined ? JSON.stringify(input.body) : undefined),
  } as Parameters<MeController["updateMe"]>[0];
  const response = await controller.updateMe(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}

export async function requestResetMyData(input: MeRequestInput = {}) {
  const repository = new InMemoryMeRepository(input.seed ?? createMeSeed());
  const walkingDistanceRepository = new InMemoryWalkingDistanceRepository(input.walkingSeed);
  const weeklyResultRepository = new InMemoryWeeklyResultRepository(input.weeklySeed);
  const pairRepository = new InMemoryPairRepository({
    listUsers: [
      { userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
      { userId: "usr_partner", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
    ],
    listPairs: [{ pairId: "pair_01", userAId: "usr_me", userBId: "usr_partner", inviteCode: null, expiresAt: null, createdAt: "2026-12-01T00:00:00.000Z" }],
  });
  const walkRepository = new InMemoryWalkRepository({ listUsers: [], mapWalkSessionsByUserId: {} });
  const controller = new MeController(new MeService(
    repository,
    () => input.now ?? FIXED_NOW,
    walkingDistanceRepository,
    weeklyResultRepository,
    pairRepository,
    walkRepository,
  ));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
  } as Parameters<MeController["resetMyData"]>[0];
  const response = await controller.resetMyData(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository, walkingDistanceRepository, weeklyResultRepository };
}
