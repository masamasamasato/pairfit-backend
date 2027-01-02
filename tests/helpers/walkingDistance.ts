import { WalkingDistanceController } from "../../src/controllers/walkingDistanceController";
import { InMemoryAccountDeletionRepository, type InMemoryAccountDeletionSeed } from "../../src/repositories/inMemoryAccountDeletionRepository";
import { InMemoryWalkingDistanceRepository, type InMemoryWalkingDistanceSeed } from "../../src/repositories/inMemoryWalkingDistanceRepository";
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
}

export async function requestSaveWalkingDistance(input: WalkingDistanceRequestInput = {}) {
  const repository = new InMemoryWalkingDistanceRepository(input.seed);
  const deletionRepository = new InMemoryAccountDeletionRepository(input.deletionSeed);
  const controller = new WalkingDistanceController(
    new WalkingDistanceService(repository, () => input.now ?? FIXED_WALKING_NOW, deletionRepository),
  );
  const event = {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    pathParameters: input.recordedDate !== undefined ? { recorded_date: input.recordedDate } : { recorded_date: "2026-12-28" },
    body: input.rawBody ?? (input.body !== undefined ? JSON.stringify(input.body) : undefined),
  } as unknown as Parameters<WalkingDistanceController["saveWalkingDistance"]>[0];
  const response = await controller.saveWalkingDistance(event);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}
