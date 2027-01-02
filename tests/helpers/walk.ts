import { WalkController } from "../../src/controllers/walkController";
import { InMemoryMediaStorageRepository } from "../../src/repositories/inMemoryMediaStorageRepository";
import { InMemoryPairRepository } from "../../src/repositories/inMemoryPairRepository";
import { InMemoryWalkRepository, type InMemoryWalkSeed } from "../../src/repositories/inMemoryWalkRepository";
import { InMemoryTravelChallengeRepository, type InMemoryTravelSeed } from "../../src/repositories/inMemoryTravelChallengeRepository";
import { InMemoryWalkingDistanceRepository, type InMemoryWalkingDistanceSeed } from "../../src/repositories/inMemoryWalkingDistanceRepository";
import { InMemoryWeeklyResultRepository, type InMemoryWeeklyResultSeed } from "../../src/repositories/inMemoryWeeklyResultRepository";
import { WalkService } from "../../src/services/walk/walkService";

export function createWalkSeed(overrides: Partial<InMemoryWalkSeed> = {}): InMemoryWalkSeed {
  return {
    listUsers: [
      { userId: "usr_me", name: "まさと", gender: "male", colorCode: "#3A668C", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
    ],
    mapWalkSessionsByUserId: {
      usr_me: [
        {
          walkId: "walk_old",
          title: "代々木公園",
          startedAt: "2026-12-20T08:00:00+09:00",
          endedAt: "2026-12-20T08:30:00+09:00",
          distanceM: 2100,
          durationSec: 1800,
          routeGeojson: { type: "LineString", coordinates: [[139.69, 35.67], [139.70, 35.68]] },
        },
        {
          walkId: "walk_new",
          title: "皇居外苑",
          startedAt: "2026-12-27T06:40:00+09:00",
          endedAt: "2026-12-27T07:22:00+09:00",
          distanceM: 3450,
          durationSec: 2520,
          routeGeojson: { type: "LineString", coordinates: [[139.75, 35.68], [139.76, 35.68]] },
        },
      ],
    },
    mapSpotsByScopeId: {
      pair_01: [
        {
          spotId: "spot_1",
          pairId: "pair_01",
          createdByUserId: "usr_me",
          name: "川沿いのベンチ",
          lat: 35.6798,
          lng: 139.7655,
          memo: "夕焼け",
          walkId: "walk_new",
          createdAt: "2026-12-27T06:58:00+09:00",
          listPhotoS3Keys: ["spots/pair_01/spot_1/video_01.mp4", "spots/pair_01/spot_1/photo_01.jpg"],
        },
      ],
    },
    ...overrides,
  };
}

export interface WalkRequestInput {
  userId?: unknown;
  body?: unknown;
  rawBody?: string;
  walkId?: unknown;
  seed?: InMemoryWalkSeed;
  now?: Date;
  weeklySeed?: InMemoryWeeklyResultSeed;
  walkingSeed?: InMemoryWalkingDistanceSeed;
  travelSeed?: InMemoryTravelSeed;
}

function defaultTravelSeed(): InMemoryTravelSeed {
  return {
    listUsers: [
      { userId: "usr_me", name: "まさと", gender: "male", colorCode: "#3A668C", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
    ],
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
  };
}

export async function requestListWalks(input: WalkRequestInput = {}) {
  const repository = new InMemoryWalkRepository(input.seed ?? createWalkSeed());
  const mediaStorage = new InMemoryMediaStorageRepository("https://cdn.example.com");
  const controller = new WalkController(new WalkService(repository, mediaStorage));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
  } as Parameters<WalkController["listWalks"]>[0];
  const response = await controller.listWalks(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}

export async function requestCreateWalk(input: WalkRequestInput = {}) {
  const repository = new InMemoryWalkRepository(input.seed ?? createWalkSeed());
  const mediaStorage = new InMemoryMediaStorageRepository("https://cdn.example.com");
  const weeklyResultRepository = new InMemoryWeeklyResultRepository(input.weeklySeed);
  const walkingDistanceRepository = new InMemoryWalkingDistanceRepository(input.walkingSeed);
  const travelChallengeRepository = new InMemoryTravelChallengeRepository(input.travelSeed ?? defaultTravelSeed());
  const pairRepository = new InMemoryPairRepository({
    listUsers: [
      { userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
      { userId: "usr_partner", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
    ],
    listPairs: [{ pairId: "pair_01", userAId: "usr_me", userBId: "usr_partner", inviteCode: null, expiresAt: null, createdAt: "2026-12-01T00:00:00.000Z" }],
  });
  const controller = new WalkController(new WalkService(
    repository,
    mediaStorage,
    () => "walk_created_01",
    pairRepository,
    () => input.now ?? new Date("2026-12-28T09:00:00+09:00"),
    weeklyResultRepository,
    walkingDistanceRepository,
    undefined,
    travelChallengeRepository,
  ));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    body: input.rawBody ?? (input.body !== undefined ? JSON.stringify(input.body) : undefined),
  } as Parameters<WalkController["createWalk"]>[0];
  const response = await controller.createWalk(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository, weeklyResultRepository, travelChallengeRepository };
}

export async function requestGetWalk(input: WalkRequestInput = {}) {
  const repository = new InMemoryWalkRepository(input.seed ?? createWalkSeed());
  const mediaStorage = new InMemoryMediaStorageRepository("https://cdn.example.com");
  const controller = new WalkController(new WalkService(repository, mediaStorage));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    pathParameters: input.walkId !== undefined ? { walk_id: input.walkId } : undefined,
  } as Parameters<WalkController["getWalk"]>[0];
  const response = await controller.getWalk(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}

export async function requestDeleteWalk(input: WalkRequestInput = {}) {
  const repository = new InMemoryWalkRepository(input.seed ?? createWalkSeed());
  repository.mapTravelDeltaMByUserId.set("usr_me", 5000);
  const mediaStorage = new InMemoryMediaStorageRepository("https://cdn.example.com");
  const weeklyResultRepository = new InMemoryWeeklyResultRepository(input.weeklySeed);
  const walkingDistanceRepository = new InMemoryWalkingDistanceRepository(input.walkingSeed);
  const travelChallengeRepository = new InMemoryTravelChallengeRepository(input.travelSeed ?? defaultTravelSeed());
  const pairRepository = new InMemoryPairRepository({
    listUsers: [
      { userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
      { userId: "usr_partner", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
    ],
    listPairs: [{ pairId: "pair_01", userAId: "usr_me", userBId: "usr_partner", inviteCode: null, expiresAt: null, createdAt: "2026-12-01T00:00:00.000Z" }],
  });
  const controller = new WalkController(new WalkService(
    repository,
    mediaStorage,
    undefined,
    pairRepository,
    () => input.now ?? new Date("2026-12-28T09:00:00+09:00"),
    weeklyResultRepository,
    walkingDistanceRepository,
    undefined,
    travelChallengeRepository,
  ));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    pathParameters: input.walkId !== undefined ? { walk_id: input.walkId } : undefined,
  } as Parameters<WalkController["deleteWalk"]>[0];
  const response = await controller.deleteWalk(event);
  return {
    status: response.statusCode,
    body: response.body ? JSON.parse(response.body) : undefined,
    repository,
    weeklyResultRepository,
    travelChallengeRepository,
  };
}
