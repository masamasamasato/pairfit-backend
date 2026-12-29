import { WeightController } from "../../src/controllers/weightController";
import { InMemoryWeightRepository, type InMemoryWeightSeed } from "../../src/repositories/inMemoryWeightRepository";
import { WeightService } from "../../src/services/weight/weightService";

export const FIXED_WEIGHT_NOW = new Date("2026-12-30T09:00:00+09:00"); // 水曜（月曜は 2026-12-28）

export function createWeightSeed(overrides: Partial<InMemoryWeightSeed> = {}): InMemoryWeightSeed {
  return {
    listUsers: [
      { userId: "usr_me", name: "まさと", gender: "male", colorCode: "#3A668C", heightCm: 170, targetWeightKg: 60.0, pairId: "pair_01" },
      { userId: "usr_partner", name: "はるか", gender: "female", colorCode: "#C25934", heightCm: 158, targetWeightKg: 49.0, pairId: "pair_01" },
      { userId: "usr_other", name: "たかし", gender: "male", colorCode: "#3D6E5E", heightCm: 175, targetWeightKg: 70.0, pairId: "pair_02" },
    ],
    mapWeightLogsByUserId: {
      usr_me: [
        { recordedDate: "2026-11-15", weightKg: 68.0, updatedAt: "2026-11-15T09:00:00+09:00" },
        { recordedDate: "2026-11-30", weightKg: 67.2, updatedAt: "2026-11-30T09:00:00+09:00" },
        { recordedDate: "2026-12-01", weightKg: 67.0, updatedAt: "2026-12-01T09:00:00+09:00" },
        { recordedDate: "2026-12-27", weightKg: 66.5, updatedAt: "2026-12-27T09:00:00+09:00" },
        { recordedDate: "2026-12-28", weightKg: 66.0, updatedAt: "2026-12-28T09:00:00+09:00" },
        { recordedDate: "2026-12-30", weightKg: 65.5, updatedAt: "2026-12-30T09:00:00+09:00" },
      ],
      usr_partner: [
        { recordedDate: "2026-12-29", weightKg: 52.0, updatedAt: "2026-12-29T09:00:00+09:00" },
      ],
      usr_other: [
        { recordedDate: "2026-12-30", weightKg: 75.0, updatedAt: "2026-12-30T09:00:00+09:00" },
      ],
    },
    ...overrides,
  };
}

export interface WeightRequestInput {
  userId?: unknown;
  period?: string;
  queryUserId?: string;
  body?: unknown;
  rawBody?: string;
  recordedDate?: string;
  seed?: InMemoryWeightSeed;
  now?: Date;
}

export async function requestListWeights(input: WeightRequestInput = {}) {
  const repository = new InMemoryWeightRepository(input.seed ?? createWeightSeed());
  const controller = new WeightController(new WeightService(repository, () => input.now ?? FIXED_WEIGHT_NOW));
  const queryParams: Record<string, string> = {};
  if (input.period !== undefined) queryParams.period = input.period;
  if (input.queryUserId !== undefined) queryParams.user_id = input.queryUserId;
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    queryStringParameters: Object.keys(queryParams).length > 0 ? queryParams : undefined,
  } as Parameters<WeightController["listWeights"]>[0];
  const response = await controller.listWeights(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}

export async function requestSaveWeight(input: WeightRequestInput = {}) {
  const repository = new InMemoryWeightRepository(input.seed ?? createWeightSeed());
  const controller = new WeightController(new WeightService(repository, () => input.now ?? FIXED_WEIGHT_NOW));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    body: input.rawBody ?? (input.body !== undefined ? JSON.stringify(input.body) : undefined),
  } as Parameters<WeightController["saveWeight"]>[0];
  const response = await controller.saveWeight(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}

export async function requestDeleteWeight(input: WeightRequestInput = {}) {
  const repository = new InMemoryWeightRepository(input.seed ?? createWeightSeed());
  const controller = new WeightController(new WeightService(repository, () => input.now ?? FIXED_WEIGHT_NOW));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    pathParameters: input.recordedDate !== undefined ? { recorded_date: input.recordedDate } : undefined,
  } as Parameters<WeightController["deleteWeight"]>[0];
  const response = await controller.deleteWeight(event);
  return {
    status: response.statusCode,
    body: response.body ? JSON.parse(response.body) : undefined,
    repository,
  };
}
