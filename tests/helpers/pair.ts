import { PairController } from "../../src/controllers/pairController";
import { InMemoryPairRepository, type InMemoryPairSeed } from "../../src/repositories/inMemoryPairRepository";
import { PairService } from "../../src/services/pair/pairService";
import { InMemoryWeeklyResultRepository, type InMemoryWeeklyResultSeed } from "../../src/repositories/inMemoryWeeklyResultRepository";
import { InMemoryWalkRepository, type InMemoryWalkSeed } from "../../src/repositories/inMemoryWalkRepository";
import { InMemoryWalkingDistanceRepository, type InMemoryWalkingDistanceSeed } from "../../src/repositories/inMemoryWalkingDistanceRepository";

export const FIXED_PAIR_NOW = new Date("2026-12-28T09:00:00Z");

export function createPairSeed(overrides: Partial<InMemoryPairSeed> = {}): InMemoryPairSeed {
  return {
    listUsers: [
      { userId: "usr_me", name: "まさと", gender: "male", colorCode: "#3A668C", area: "東京都", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
      { userId: "usr_partner", name: "はるか", gender: "female", colorCode: "#C25934", area: "神奈川県", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
      { userId: "usr_solo", name: "けんた", gender: "male", colorCode: "#3A668C", area: "千葉県", heightCm: 175, targetWeightKg: 68, pairId: null },
    ],
    listPairs: [
      {
        pairId: "pair_01",
        userAId: "usr_me",
        userBId: "usr_partner",
        inviteCode: null,
        expiresAt: null,
        createdAt: "2026-12-01T09:00:00Z",
      },
    ],
    mapWeightLogsByUserId: {
      usr_partner: [{ recordedDate: "2026-12-28", weightKg: 52.0 }],
    },
    ...overrides,
  };
}

export interface PairRequestInput {
  userId?: unknown;
  body?: unknown;
  rawBody?: string;
  seed?: InMemoryPairSeed;
  now?: Date;
  listInviteCodes?: string[];
  weeklySeed?: InMemoryWeeklyResultSeed;
  walkSeed?: InMemoryWalkSeed;
  walkingSeed?: InMemoryWalkingDistanceSeed;
}

function buildPairEvent(input: PairRequestInput) {
  return {
    requestContext: "userId" in input
      ? (input.userId === undefined ? {} : { authorizer: { jwt: { claims: { sub: input.userId } } } })
      : { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
    body: input.rawBody ?? (input.body !== undefined ? JSON.stringify(input.body) : undefined),
  };
}

function createPairController(input: PairRequestInput) {
  const repository = new InMemoryPairRepository(input.seed ?? createPairSeed());
  let inviteIndex = 0;
  const createInviteCode = () => {
    if (!input.listInviteCodes) return "PF-7K2M9Q";
    const inviteCode = input.listInviteCodes[inviteIndex] ?? input.listInviteCodes[input.listInviteCodes.length - 1]!;
    inviteIndex += 1;
    return inviteCode;
  };
  const weeklyResultRepository = new InMemoryWeeklyResultRepository(input.weeklySeed);
  const walkRepository = new InMemoryWalkRepository(input.walkSeed ?? { listUsers: [], mapWalkSessionsByUserId: {} });
  const walkingDistanceRepository = new InMemoryWalkingDistanceRepository(input.walkingSeed);
  const service = new PairService(
    repository,
    () => input.now ?? FIXED_PAIR_NOW,
    createInviteCode,
    () => "pair_new01",
    weeklyResultRepository,
    walkRepository,
    walkingDistanceRepository,
  );
  return { controller: new PairController(service), repository, weeklyResultRepository };
}

export async function requestGetPair(input: PairRequestInput = {}) {
  const { controller, repository } = createPairController(input);
  const response = await controller.getPair(buildPairEvent(input) as Parameters<PairController["getPair"]>[0]);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}

export async function requestDeletePair(input: PairRequestInput = {}) {
  const { controller, repository, weeklyResultRepository } = createPairController(input);
  const response = await controller.deletePair(buildPairEvent(input) as Parameters<PairController["deletePair"]>[0]);
  return { status: response.statusCode, body: JSON.parse(response.body), repository, weeklyResultRepository };
}

export async function requestCreatePairInvite(input: PairRequestInput = {}) {
  const { controller, repository } = createPairController(input);
  const response = await controller.createPairInvite(buildPairEvent(input) as Parameters<PairController["createPairInvite"]>[0]);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}

export async function requestJoinPair(input: PairRequestInput = {}) {
  const { controller, repository } = createPairController(input);
  const response = await controller.joinPair(buildPairEvent(input) as Parameters<PairController["joinPair"]>[0]);
  return { status: response.statusCode, body: JSON.parse(response.body), repository };
}

export async function requestCreateInviteAndJoin(input: PairRequestInput & { joinUserId: string }) {
  const { controller, repository } = createPairController(input);
  const inviteResponse = await controller.createPairInvite(buildPairEvent(input) as Parameters<PairController["createPairInvite"]>[0]);
  const inviteBody = JSON.parse(inviteResponse.body);
  const joinEvent = buildPairEvent({ userId: input.joinUserId, body: { invite_code: inviteBody.invite_code } });
  const joinResponse = await controller.joinPair(joinEvent as Parameters<PairController["joinPair"]>[0]);
  return {
    status: inviteResponse.statusCode,
    body: inviteBody,
    joinStatus: joinResponse.statusCode,
    joinBody: JSON.parse(joinResponse.body),
    repository,
  };
}
