import { WeightController } from "../../src/controllers/weightController";
import { InMemoryWeightRepository, type InMemoryWeightSeed } from "../../src/repositories/inMemoryWeightRepository";
import { WeightService } from "../../src/services/weight/weightService";

export const FIXED_WEIGHT_NOW = new Date("2026-12-30T09:00:00+09:00"); // 水曜（月曜は 2026-12-28）

export function createWeightSeed(overrides: Partial<InMemoryWeightSeed> = {}): InMemoryWeightSeed {
  return {
    listUsers: [
      { userId: "usr_me", name: "まさと", gender: "male", colorCode: "#3A668C", heightCm: 170, targetWeightKg: 60.0, pairId: "pair_01" },
    ],
    mapWeightLogsByUserId: {
      usr_me: [
        { recordedDate: "2026-11-15", weightKg: 68.0, updatedAt: "2026-11-15T09:00:00+09:00" },
        { recordedDate: "2026-12-27", weightKg: 66.5, updatedAt: "2026-12-27T09:00:00+09:00" },
        { recordedDate: "2026-12-28", weightKg: 66.0, updatedAt: "2026-12-28T09:00:00+09:00" },
        { recordedDate: "2026-12-30", weightKg: 65.5, updatedAt: "2026-12-30T09:00:00+09:00" },
      ],
    },
    ...overrides,
  };
}

export interface WeightRequestInput {
  userId?: unknown;
  period?: string;
  body?: unknown;
  rawBody?: string;
  recordedDate?: string;
  seed?: InMemoryWeightSeed;
  now?: Date;
}

export async function requestListWeights(input: WeightRequestInput = {}) {
  const repository = new InMemoryWeightRepository(input.seed ?? createWeightSeed());
  const controller = new WeightController(new WeightService(repository, () => input.now ?? FIXED_WEIGHT_NOW));
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    queryStringParameters: input.period !== undefined ? { period: input.period } : undefined,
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
