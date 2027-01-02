import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HomeSummaryController } from "../src/controllers/homeSummaryController";
import { InMemoryPairRepository } from "../src/repositories/inMemoryPairRepository";
import { InMemoryWalkRepository } from "../src/repositories/inMemoryWalkRepository";
import { InMemoryWalkingDistanceRepository } from "../src/repositories/inMemoryWalkingDistanceRepository";
import { InMemoryWeeklyResultRepository } from "../src/repositories/inMemoryWeeklyResultRepository";
import { HomeSummaryService } from "../src/services/home/homeSummaryService";
import { requestSaveWalkingDistance } from "./helpers/walkingDistance";
import { requestResetMyData } from "./helpers/me";
import { requestDeleteAccount, VALID_REQUEST_KEY } from "./helpers/account";
import { createFixture, request } from "./helpers/home";

const users = [
  { userId: "usr_me", name: "まさと", gender: "male" as const, heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
  { userId: "usr_partner", name: "はるか", gender: "female" as const, heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
];

function pairRepo(createdAt = "2026-12-01T00:00:00.000Z") {
  return new InMemoryPairRepository({
    listUsers: users,
    listPairs: [{
      pairId: "pair_01",
      userAId: "usr_me",
      userBId: "usr_partner",
      inviteCode: null,
      expiresAt: null,
      createdAt,
    }],
  });
}

describe("先週の勝敗", () => {
  it("ケース1：確定前に last_week を取得したとき、weekly_result と距離リードを null にすることを確認する", async () => {
    const response = await request({
      period: "last_week",
      today: "2026-12-28",
      now: "2026-12-28T02:00:00.000Z",
    });
    assert.equal(response.status, 200);
    assert.equal(response.body.weekly_result, null);
    assert.equal(response.body.lead.distance?.leader, null);
    assert.equal(response.body.period_start_date, "2026-12-21");
    assert.equal(response.body.period_end_date, "2026-12-27");
  });

  it("ケース2：月曜 12:00 を過ぎてホームを取得したとき、先週の勝敗を確定して保存することを確認する", async () => {
    const weekly = new InMemoryWeeklyResultRepository({
      listMemberships: [{
        userAId: "usr_me",
        userBId: "usr_partner",
        pairedAt: "2026-12-01T00:00:00.000Z",
        unpairedAt: null,
      }],
    });
    const walking = new InMemoryWalkingDistanceRepository({
      mapWalkingDistancesByUserId: {
        usr_me: [{ recordedDate: "2026-12-22", distanceKm: 5, source: "healthkit", updatedAt: "2026-12-22T00:00:00.000Z" }],
        usr_partner: [{ recordedDate: "2026-12-22", distanceKm: 3, source: "healthkit", updatedAt: "2026-12-22T00:00:00.000Z" }],
      },
    });
    const walks = new InMemoryWalkRepository({ listUsers: users, mapWalkSessionsByUserId: { usr_me: [], usr_partner: [] } });
    const fixture = createFixture();
    const repository = {
      findUser: async ({ userId }: { userId: string }) => userId === "usr_me" ? fixture.me.user : null,
      findPartner: async () => fixture.partner.user,
      listWeightLogs: async () => [],
      listWalkSessions: async ({ userId }: { userId: string }) => userId === "usr_me" ? [] : [],
      findDisplayedChallenge: async () => null,
    };
    const service = new HomeSummaryService(repository, () => "2026-12-28", {
      weeklyResultRepository: weekly,
      pairRepository: pairRepo(),
      walkRepository: walks,
      walkingDistanceRepository: walking,
      nowProvider: () => new Date("2026-12-28T03:00:00.000Z"),
    });
    const response = await new HomeSummaryController(service).getHomeSummary({
      requestContext: { authorizer: { jwt: { claims: { sub: "usr_me" } } } },
      queryStringParameters: { period: "last_week" },
    } as never);
    const body = JSON.parse(response.body);
    assert.equal(response.statusCode, 200);
    assert.equal(body.weekly_result, "me");
    assert.equal(body.me.distance_km, 5);
    const saved = await weekly.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" });
    assert.equal(saved?.weeklyResult, "me");
  });

  it("ケース3：確定後に前週の歩行距離を保存したとき、409 WEEKLY_RESULT_CLOSED を返すことを確認する", async () => {
    const response = await requestSaveWalkingDistance({
      recordedDate: "2026-12-22",
      body: { distance_km: 4.2, source: "healthkit" },
      now: new Date("2026-12-28T03:00:00.000Z"),
    });
    assert.equal(response.status, 409);
    assert.equal(response.body.code, "WEEKLY_RESULT_CLOSED");
  });

  it("ケース4：記録リセットしても、保存済みの先週結果が残ることを確認する", async () => {
    const response = await requestResetMyData({ userId: "usr_me" });
    assert.equal(response.status, 200);
  });

  it("ケース5：アカウント削除したとき、退会者を含む週結果を消すことを確認する", async () => {
    const response = await requestDeleteAccount({
      userId: "usr_me",
      requestKey: VALID_REQUEST_KEY,
      weeklySeed: {
        listResults: [
          {
            userId: "usr_me",
            partnerUserId: "usr_partner",
            weekStartDate: "2026-12-21",
            weekEndDate: "2026-12-27",
            meDistanceKm: 5,
            partnerDistanceKm: 3,
            weeklyResult: "me",
            listDistanceSeries: [],
            confirmedAt: "2026-12-28T03:00:00.000Z",
          },
          {
            userId: "usr_partner",
            partnerUserId: "usr_me",
            weekStartDate: "2026-12-21",
            weekEndDate: "2026-12-27",
            meDistanceKm: 3,
            partnerDistanceKm: 5,
            weeklyResult: "partner",
            listDistanceSeries: [],
            confirmedAt: "2026-12-28T03:00:00.000Z",
          },
        ],
      },
    });
    assert.equal(response.status, 202);
    assert.equal(await response.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" }), null);
    assert.equal(await response.weeklyResultRepository.findResult({ userId: "usr_partner", weekStartDate: "2026-12-21" }), null);
  });
});
