import assert from "node:assert/strict";
import { mock } from "node:test";
import { HomeSummaryController } from "../../src/controllers/homeSummaryController";
import type { GetHomeSummaryControllerInput } from "../../src/controllers/models";
import type { components } from "../../src/generated/api-types";
import type { HomeRepository } from "../../src/repositories/homeRepository";
import type {
  TravelChallengeRecord, UserRecord, WalkSessionRecord, WeightLogRecord,
} from "../../src/repositories/models";
import { HomeSummaryService } from "../../src/services/home/homeSummaryService";

interface Person {
  user: UserRecord;
  listWeightLogs: WeightLogRecord[];
  listWalkSessions: WalkSessionRecord[];
}
export interface HomeData {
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
export type Home = components["schemas"]["HomeSummary"] & { code?: string; message?: string };

export const weight = (recordedDate: string, weightKg: number): WeightLogRecord => ({ recordedDate, weightKg });
export const walk = (time: string, distanceM: number): WalkSessionRecord => ({
  startedAt: time.length === 10 ? `${time}T09:00:00+09:00` : time,
  distanceM,
});

// 既定の今日は 2026-12-30（水曜日）。週の開始日は 2026-12-28
export function initialData(): HomeData {
  return {
    me: {
      user: { userId: "usr_me", name: "あなた", gender: "male", colorCode: "#3A668C", heightCm: 100, targetWeightKg: null, pairId: "pair_01" },
      listWeightLogs: [],
      listWalkSessions: [],
    },
    partner: {
      user: { userId: "usr_partner", name: "パートナー", gender: "female", colorCode: "#C25934", heightCm: 100, targetWeightKg: null, pairId: "pair_01" },
      listWeightLogs: [],
      listWalkSessions: [],
    },
    listOtherPeople: [],
    registered: true,
    paired: true,
    challenge: {
      courseId: "kanto",
      courseName: "関東一周",
      displayed: true,
      totalDistanceKm: 520,
      checkpoints: [
        { name: "横浜", distanceKm: 60 },
        { name: "千葉", distanceKm: 140 },
        { name: "東京", distanceKm: 520 },
      ],
    },
  };
}

export async function request(setup: (d: HomeData) => void = () => {}, options: RequestOptions = {}) {
  const d = initialData();
  setup(d);
  const listPeople = [d.me, d.partner, ...d.listOtherPeople];
  const listReadUserIds: string[] = [];
  const person = (userId: string): Person => {
    listReadUserIds.push(userId);
    const found = listPeople.find((p) => p.user.userId === userId);
    assert.ok(found, `存在しない利用者の記録を取得した: ${userId}`);
    return found;
  };
  const repository: HomeRepository = {
    async findUser({ userId }) {
      listReadUserIds.push(userId);
      if (d.failure) throw d.failure.error;
      return d.registered ? listPeople.find((p) => p.user.userId === userId)?.user ?? null : null;
    },
    async findPartner({ userId }) {
      if (!d.paired) return null;
      const user = listPeople.find((p) => p.user.userId === userId)?.user;
      return user?.pairId == null ? null : listPeople.find((p) => p.user.userId !== userId && p.user.pairId === user.pairId)?.user ?? null;
    },
    async listWeightLogs({ userId }) { return person(userId).listWeightLogs; },
    async listWalkSessions({ userId }) { return person(userId).listWalkSessions; },
    async findDisplayedTravelChallenge({ pairId }) {
      listReadUserIds.push(pairId);
      return d.challenge;
    },
  };
  const user = "user" in options ? options.user : "usr_me";
  const event = "event" in options ? options.event : {
    requestContext: { authorizer: { jwt: { claims: { sub: user } } } },
    queryStringParameters: "period" in options ? { period: options.period } : undefined,
  };
  const service = new HomeSummaryService(repository, options.now ? undefined : () => options.today ?? "2026-12-30");
  if (options.now) mock.timers.enable({ apis: ["Date"], now: new Date(options.now) });
  try {
    const res = await new HomeSummaryController(service).getHomeSummary(event as GetHomeSummaryControllerInput);
    return {
      status: res.statusCode,
      contentType: res.headers["content-type"],
      body: JSON.parse(res.body) as Home,
      listReadUserIds,
    };
  } finally {
    if (options.now) mock.timers.reset();
  }
}

export async function home(setup?: (d: HomeData) => void, options?: RequestOptions): Promise<Home> {
  const res = await request(setup, options);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.contentType, "application/json");
  return res.body;
}
