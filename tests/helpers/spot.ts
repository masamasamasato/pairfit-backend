import { SpotController } from "../../src/controllers/spotController";
import { InMemoryMediaStorageRepository } from "../../src/repositories/inMemoryMediaStorageRepository";
import { InMemorySpotRepository, type InMemorySpotSeed } from "../../src/repositories/inMemorySpotRepository";
import { SpotService } from "../../src/services/spot/spotService";

export function createSpotSeed(overrides: Partial<InMemorySpotSeed> = {}): InMemorySpotSeed {
  return {
    listUsers: [
      { userId: "usr_me", name: "まさと", gender: "male", colorCode: "#3A668C", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
      { userId: "usr_partner", name: "はるか", gender: "female", colorCode: "#C25934", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
      { userId: "usr_other", name: "たかし", gender: "male", colorCode: "#3A668C", heightCm: 175, targetWeightKg: 68, pairId: "pair_02" },
    ],
    mapSpotsByScopeId: {
      pair_01: [
        {
          spotId: "spot_old",
          pairId: "pair_01",
          createdByUserId: "usr_partner",
          name: "隅田川の桜並木",
          lat: 35.7101,
          lng: 139.8015,
          memo: "春にお花見",
          walkId: "walk_1",
          createdAt: "2026-12-15T16:52:00+09:00",
          listPhotoS3Keys: [],
        },
        {
          spotId: "spot_new",
          pairId: "pair_01",
          createdByUserId: "usr_me",
          name: "川沿いのベンチ",
          lat: 35.6798,
          lng: 139.7655,
          memo: "夕焼け",
          walkId: "walk_2",
          createdAt: "2026-12-27T06:58:00+09:00",
          listPhotoS3Keys: ["spots/pair_01/spot_new/photo_01.jpg", "spots/pair_01/spot_new/clip_01.mp4"],
        },
      ],
      pair_02: [
        {
          spotId: "spot_other",
          pairId: "pair_02",
          createdByUserId: "usr_other",
          name: "別ペアのスポット",
          lat: 35.65,
          lng: 139.70,
          memo: null,
          walkId: null,
          createdAt: "2026-12-28T10:00:00+09:00",
          listPhotoS3Keys: [],
        },
      ],
    },
    ...overrides,
  };
}

export const FIXED_SPOT_NOW = new Date("2026-12-28T09:00:00Z");

export interface SpotRequestInput {
  userId?: unknown;
  body?: unknown;
  rawBody?: string;
  spotId?: string;
  seed?: InMemorySpotSeed;
}

export async function requestListSpots(input: SpotRequestInput = {}) {
  const repository = new InMemorySpotRepository(input.seed ?? createSpotSeed());
  const mediaStorage = new InMemoryMediaStorageRepository("https://cdn.example.com");
  const controller = new SpotController(new SpotService(repository, mediaStorage));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
  } as Parameters<SpotController["listSpots"]>[0];
  const response = await controller.listSpots(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}

export async function requestCreateSpot(input: SpotRequestInput = {}) {
  const repository = new InMemorySpotRepository(input.seed ?? createSpotSeed());
  const mediaStorage = new InMemoryMediaStorageRepository("https://cdn.example.com");
  const controller = new SpotController(
    new SpotService(repository, mediaStorage, () => FIXED_SPOT_NOW, () => "spot_created_01"),
  );
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    body: input.rawBody ?? (input.body !== undefined ? JSON.stringify(input.body) : undefined),
  } as Parameters<SpotController["createSpot"]>[0];
  const response = await controller.createSpot(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}

export async function requestUpdateSpot(input: SpotRequestInput = {}) {
  const repository = new InMemorySpotRepository(input.seed ?? createSpotSeed());
  const mediaStorage = new InMemoryMediaStorageRepository("https://cdn.example.com");
  const controller = new SpotController(new SpotService(repository, mediaStorage, () => FIXED_SPOT_NOW));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    pathParameters: input.spotId !== undefined ? { spot_id: input.spotId } : undefined,
    body: input.rawBody ?? (input.body !== undefined ? JSON.stringify(input.body) : undefined),
  } as Parameters<SpotController["updateSpot"]>[0];
  const response = await controller.updateSpot(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}

export async function requestDeleteSpot(input: SpotRequestInput = {}) {
  const repository = new InMemorySpotRepository(input.seed ?? createSpotSeed());
  const mediaStorage = new InMemoryMediaStorageRepository("https://cdn.example.com");
  const controller = new SpotController(new SpotService(repository, mediaStorage, () => FIXED_SPOT_NOW));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    pathParameters: input.spotId !== undefined ? { spot_id: input.spotId } : undefined,
  } as Parameters<SpotController["deleteSpot"]>[0];
  const response = await controller.deleteSpot(event);
  return {
    status: response.statusCode,
    body: response.body ? JSON.parse(response.body) : undefined,
    repository,
  };
}
