import { TravelChallengeController } from "../../src/controllers/travelChallengeController";
import {
  InMemoryTravelChallengeRepository,
  type InMemoryTravelSeed,
} from "../../src/repositories/inMemoryTravelChallengeRepository";
import { TravelChallengeService } from "../../src/services/travelChallenge/travelChallengeService";

export function createTravelSeed(overrides: Partial<InMemoryTravelSeed> = {}): InMemoryTravelSeed {
  return {
    listUsers: [
      { userId: "usr_me", name: "まさと", gender: "male", colorCode: "#3A668C", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
      { userId: "usr_partner", name: "はるか", gender: "female", colorCode: "#C25934", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
      { userId: "usr_solo", name: "けんた", gender: "male", colorCode: "#3D6E5E", heightCm: 175, targetWeightKg: 68, pairId: null },
    ],
    mapTravelStatesByScopeId: {
      pair_01: [
        {
          scopeId: "pair_01",
          courseId: "kanto",
          status: "in_progress",
          displayed: true,
          startedAt: "2026-11-01T20:15:00+09:00",
          mapDistanceKmByUserId: { usr_me: 18.4, usr_partner: 31.2 },
        },
        {
          scopeId: "pair_01",
          courseId: "japan",
          status: "in_progress",
          displayed: false,
          startedAt: "2026-11-01T20:15:00+09:00",
          mapDistanceKmByUserId: { usr_me: 18.4, usr_partner: 31.2 },
        },
      ],
    },
    ...overrides,
  };
}

export interface TravelRequestInput {
  userId?: unknown;
  courseId?: string;
  seed?: InMemoryTravelSeed;
}

export async function requestListTravelChallenges(input: TravelRequestInput = {}) {
  const repository = new InMemoryTravelChallengeRepository(input.seed ?? createTravelSeed());
  const controller = new TravelChallengeController(new TravelChallengeService(repository));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
  } as Parameters<TravelChallengeController["listTravelChallenges"]>[0];
  const response = await controller.listTravelChallenges(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}

export const FIXED_TRAVEL_NOW = new Date("2026-12-28T09:00:00Z");

export async function requestSelectTravelChallenge(input: TravelRequestInput = {}) {
  const repository = new InMemoryTravelChallengeRepository(input.seed ?? createTravelSeed());
  const controller = new TravelChallengeController(
    new TravelChallengeService(repository, () => FIXED_TRAVEL_NOW),
  );
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    pathParameters: input.courseId !== undefined ? { course_id: input.courseId } : undefined,
  } as Parameters<TravelChallengeController["selectTravelChallenge"]>[0];
  const response = await controller.selectTravelChallenge(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}
