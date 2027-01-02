import assert from "node:assert/strict";
import { mock } from "node:test";
import { HomeSummaryController } from "../../src/controllers/homeSummaryController";
import type { GetHomeSummaryControllerInput } from "../../src/controllers/models";
import type { components } from "../../src/generated/api-types";
import type { HomeRepository } from "../../src/repositories/homeRepository";
import type {
  TravelChallengeRecord, UserRecord, WalkSessionRecord, WalkingDistanceRecord, WeightLogRecord,
} from "../../src/repositories/models";
import { InMemoryWalkingDistanceRepository } from "../../src/repositories/inMemoryWalkingDistanceRepository";
import { HomeSummaryService } from "../../src/services/home/homeSummaryService";

interface Person {
  user: UserRecord;
  listWeightLogs: WeightLogRecord[];
  listWalkSessions: WalkSessionRecord[];
  listWalkingDistances: WalkingDistanceRecord[];
}
export interface HomeFixture {
  me: Person;
  partner: Person;
  listOtherPeople: Person[];
  registered: boolean;
  paired: boolean;
  challenge: TravelChallengeRecord | null;
  failure?: { error: unknown };
}
interface RequestOptions {
  period?: unknown;
  user?: unknown;
  event?: unknown;
  today?: string;
  now?: string;
}
interface PersonInput {
  user?: Partial<UserRecord> & Partial<Record<"weightKg" | "weight_kg" | "bmi", number>>;
  listWeightLogs?: WeightLogRecord[];
  listWalkSessions?: WalkSessionRecord[];
  listWalkingDistances?: WalkingDistanceRecord[];
}
export interface HomeInput extends RequestOptions {
  me?: PersonInput;
  partner?: PersonInput;
  listOtherPeople?: Person[];
  registered?: boolean;
  paired?: boolean;
  challenge?: (Partial<TravelChallengeRecord> & { weight_kg?: number }) | null;
  failure?: { error: unknown };
  weekly?: {
    weeklyResultRepository: import("../../src/repositories/weeklyResultRepository").WeeklyResultRepository;
    pairRepository: import("../../src/repositories/pairRepository").PairRepository;
    walkRepository: import("../../src/repositories/walkRepository").WalkRepository;
    walkingDistanceRepository?: import("../../src/repositories/walkingDistanceRepository").WalkingDistanceRepository;
    now?: Date;
  };
}

export type HomeResponse = components["schemas"]["HomeSummary"] & { code?: string; message?: string };

export const weight = (recordedDate: string, weightKg: number): WeightLogRecord => ({ recordedDate, weightKg });
export const walk = (time: string, distanceM: number): WalkSessionRecord => ({
  startedAt: time.length === 10 ? `${time}T09:00:00+09:00` : time,
  distanceM,
});
export const walking = (recordedDate: string, distanceKm: number): WalkingDistanceRecord => ({
  recordedDate,
  distanceKm,
  source: "healthkit",
  updatedAt: `${recordedDate}T00:00:00.000Z`,
});

// 既定の今日は 2026-12-30（水曜日）。週の開始日は 2026-12-28
export function createFixture(): HomeFixture {
  return {
    me: {
      user: { userId: "usr_me", name: "あなた", gender: "male", colorCode: "#3A668C", heightCm: 100, targetWeightKg: null, pairId: "pair_01" },
      listWeightLogs: [],
      listWalkSessions: [],
      listWalkingDistances: [],
    },
    partner: {
      user: { userId: "usr_partner", name: "パートナー", gender: "female", colorCode: "#C25934", heightCm: 100, targetWeightKg: null, pairId: "pair_01" },
      listWeightLogs: [],
      listWalkSessions: [],
      listWalkingDistances: [],
    },
    listOtherPeople: [],
    registered: true,
    paired: true,
    challenge: {
      courseId: "kanto",
      courseName: "関東一周",
      displayed: true,
      startedAt: "2026-10-01T00:00:00+09:00",
      totalDistanceKm: 520,
      checkpoints: [
        { name: "横浜", distanceKm: 60 },
        { name: "千葉", distanceKm: 140 },
        { name: "東京", distanceKm: 520 },
      ],
    },
  };
}

function applyPerson(person: Person, input: PersonInput = {}): Person {
  const user = { ...person.user, ...input.user };
  // undefined を指定した項目は、未登録としてプロフィールから取り除く
  for (const key of Object.keys(user) as (keyof typeof user)[]) {
    if (user[key] === undefined) delete user[key];
  }
  return {
    user,
    listWeightLogs: [...(input.listWeightLogs ?? person.listWeightLogs)],
    listWalkSessions: [...(input.listWalkSessions ?? person.listWalkSessions)],
    listWalkingDistances: [...(input.listWalkingDistances ?? person.listWalkingDistances)],
  };
}

export async function request(input: HomeInput = {}) {
  const fixture = createFixture();
  fixture.me = applyPerson(fixture.me, input.me);
  fixture.partner = applyPerson(fixture.partner, input.partner);
  if (input.listOtherPeople) fixture.listOtherPeople = input.listOtherPeople;
  if (input.registered !== undefined) fixture.registered = input.registered;
  if (input.paired !== undefined) fixture.paired = input.paired;
  if (input.failure) fixture.failure = input.failure;
  if (input.challenge === null) {
    fixture.challenge = null;
  } else if (input.challenge && fixture.challenge) {
    fixture.challenge = { ...fixture.challenge, ...input.challenge };
  }
  const listPeople = [fixture.me, fixture.partner, ...fixture.listOtherPeople];
  const listReadUserIds: string[] = [];
  const person = (userId: string): Person => {
    listReadUserIds.push(userId);
    const matchedPerson = listPeople.find((listedPerson) => listedPerson.user.userId === userId);
    assert.ok(matchedPerson, `存在しない利用者の記録を取得した: ${userId}`);
    return matchedPerson;
  };
  const repository: HomeRepository = {
    async findUser({ userId }) {
      listReadUserIds.push(userId);
      if (fixture.failure) throw fixture.failure.error;
      return fixture.registered ? listPeople.find((listedPerson) => listedPerson.user.userId === userId)?.user ?? null : null;
    },
    async findPartner({ userId }) {
      if (!fixture.paired) return null;
      const user = listPeople.find((listedPerson) => listedPerson.user.userId === userId)?.user;
      return user?.pairId == null ? null : listPeople.find((listedPerson) => listedPerson.user.userId !== userId && listedPerson.user.pairId === user.pairId)?.user ?? null;
    },
    async listWeightLogs({ userId }) { return person(userId).listWeightLogs; },
    async listWalkSessions({ userId }) { return person(userId).listWalkSessions; },
    async findDisplayedChallenge({ pairId }) {
      listReadUserIds.push(pairId);
      return fixture.challenge;
    },
  };
  const user = "user" in input ? input.user : "usr_me";
  const event = "event" in input ? input.event : {
    requestContext: { authorizer: { jwt: { claims: { sub: user } } } },
    queryStringParameters: "period" in input ? { period: input.period } : undefined,
  };
  const walkingDistanceRepository = input.weekly?.walkingDistanceRepository ?? new InMemoryWalkingDistanceRepository({
    mapWalkingDistancesByUserId: Object.fromEntries(
      listPeople.map((listedPerson) => [listedPerson.user.userId, listedPerson.listWalkingDistances]),
    ),
  });
  const service = new HomeSummaryService(
    repository,
    input.now ? undefined : () => input.today ?? "2026-12-30",
    input.weekly
      ? {
          weeklyResultRepository: input.weekly.weeklyResultRepository,
          pairRepository: input.weekly.pairRepository,
          walkRepository: input.weekly.walkRepository,
          walkingDistanceRepository,
          nowProvider: () => input.weekly?.now ?? new Date(input.now ?? "2026-12-28T03:00:00.000Z"),
        }
      : undefined,
    walkingDistanceRepository,
  );
  if (input.now) mock.timers.enable({ apis: ["Date"], now: new Date(input.now) });
  try {
    const response = await new HomeSummaryController(service).getHomeSummary(event as GetHomeSummaryControllerInput);
    return {
      status: response.statusCode,
      contentType: response.headers["content-type"],
      body: JSON.parse(response.body) as HomeResponse,
      listReadUserIds,
    };
  } finally {
    if (input.now) mock.timers.reset();
  }
}

export async function home(input: HomeInput = {}): Promise<HomeResponse> {
  const response = await request(input);
  assert.equal(response.status, 200, JSON.stringify(response.body));
  assert.equal(response.contentType, "application/json");
  return response.body;
}
