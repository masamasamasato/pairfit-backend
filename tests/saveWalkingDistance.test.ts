import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestSaveWalkingDistance } from "./helpers/walkingDistance";
import { requestResetMyData } from "./helpers/me";
import { requestDeleteAccount, VALID_REQUEST_KEY } from "./helpers/account";

const validBody = { distance_km: 4.2, source: "healthkit" };

describe("歩行距離保存", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, body: validBody };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance(inputData1);
      assert.equal(response.status, 401);
      assert.equal(response.body.code, "UNAUTHORIZED");
    });
  });

  describe("保存と上書き", () => {
    it("ケース1：その日の歩行距離を保存したとき、200 で保存内容を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({ recordedDate: "2026-12-28", body: validBody });
      assert.equal(response.status, 200);
      assert.equal(response.body.recorded_date, "2026-12-28");
      assert.equal(response.body.distance_km, 4.2);
      assert.equal(response.body.source, "healthkit");
      assert.equal(typeof response.body.updated_at, "string");
    });

    it("ケース2：同じ日付を再度保存したとき、件数を増やさず上書きすることを確認する", async () => {
      const repositorySeed = {
        mapWalkingDistancesByUserId: {
          usr_me: [{ recordedDate: "2026-12-28", distanceKm: 1.0, source: "healthkit" as const, updatedAt: "2026-12-28T00:00:00.000Z" }],
        },
      };
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: { distance_km: 5.5, source: "healthkit" },
        seed: repositorySeed,
      });
      assert.equal(response.status, 200);
      const listRecords = await response.repository.listWalkingDistances({ userId: "usr_me" });
      assert.equal(listRecords.length, 1);
      assert.equal(listRecords[0]?.distanceKm, 5.5);
    });
  });

  describe("日付と入力値", () => {
    it("ケース1：日本時間の今日より後の日付のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({ recordedDate: "2026-12-29", body: validBody });
      assert.equal(response.status, 400);
      assert.equal(response.body.code, "INVALID_REQUEST");
    });

    it("ケース2：7日より古い日付のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({ recordedDate: "2026-12-20", body: validBody });
      assert.equal(response.status, 400);
      assert.equal(response.body.code, "INVALID_REQUEST");
    });

    it("ケース3：ちょうど7日前の日付のとき、保存できることを確認する", async () => {
      const response = await requestSaveWalkingDistance({ recordedDate: "2026-12-21", body: validBody });
      assert.equal(response.status, 200);
    });

    it("ケース4：歩行距離が 0.1km 単位でないとき、400 INVALID_WALKING_DISTANCE を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: { distance_km: 4.25, source: "healthkit" },
      });
      assert.equal(response.status, 400);
      assert.equal(response.body.code, "INVALID_WALKING_DISTANCE");
    });

    it("ケース5：source が healthkit 以外のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: { distance_km: 4.2, source: "manual" },
      });
      assert.equal(response.status, 400);
      assert.equal(response.body.code, "INVALID_REQUEST");
    });

    it("ケース6：歩行距離が上限の 200.0km のとき、保存できることを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: { distance_km: 200, source: "healthkit" },
      });
      assert.equal(response.status, 200);
    });

    it("ケース7：歩行距離が 200.1km のとき、400 INVALID_WALKING_DISTANCE を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: { distance_km: 200.1, source: "healthkit" },
      });
      assert.equal(response.status, 400);
      assert.equal(response.body.code, "INVALID_WALKING_DISTANCE");
    });
  });

  describe("削除中の書き込み拒否", () => {
    it("ケース1：アカウント削除中に歩行距離を保存したとき、409 ACCOUNT_DELETION_IN_PROGRESS を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: validBody,
        deletionSeed: {
          listJobs: [{
            deletionId: "del_fixed",
            userId: "usr_me",
            deletionReceipt: "rcpt_7f3c9a1e5b8d2f4a6c0e9b1d3f5a7c9",
            status: "pending",
            deletionStarted: true,
            listRequestKeys: ["req_7f3c9a1e5b8d2f4a6c0e9b1d3f5a7c9e"],
            appleRefreshToken: null,
            appleRevoked: false,
            startedAt: "2026-12-28T00:00:00.000Z",
            completedAt: null,
            lastUploadExpiresAt: null,
            dataDeleted: false,
          }],
        },
      });
      assert.equal(response.status, 409);
      assert.equal(response.body.code, "ACCOUNT_DELETION_IN_PROGRESS");
    });
  });

  describe("記録リセットとアカウント削除", () => {
    it("ケース1：記録リセットしたとき、自分の歩行距離を消すことを確認する", async () => {
      const response = await requestResetMyData({
        userId: "usr_me",
        walkingSeed: {
          mapWalkingDistancesByUserId: {
            usr_me: [{ recordedDate: "2026-12-28", distanceKm: 4.2, source: "healthkit", updatedAt: "2026-12-28T00:00:00.000Z" }],
            usr_partner: [{ recordedDate: "2026-12-28", distanceKm: 3.1, source: "healthkit", updatedAt: "2026-12-28T00:00:00.000Z" }],
          },
        },
      });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.walkingDistanceRepository.listWalkingDistances({ userId: "usr_me" }), []);
      assert.equal((await response.walkingDistanceRepository.listWalkingDistances({ userId: "usr_partner" })).length, 1);
    });

    it("ケース2：アカウント削除を始めたとき、本人の歩行距離を消すことを確認する", async () => {
      const response = await requestDeleteAccount({
        userId: "usr_me",
        requestKey: VALID_REQUEST_KEY,
        walkingSeed: {
          mapWalkingDistancesByUserId: {
            usr_me: [{ recordedDate: "2026-12-28", distanceKm: 4.2, source: "healthkit", updatedAt: "2026-12-28T00:00:00.000Z" }],
            usr_partner: [{ recordedDate: "2026-12-28", distanceKm: 3.1, source: "healthkit", updatedAt: "2026-12-28T00:00:00.000Z" }],
          },
        },
      });
      assert.equal(response.status, 202);
      assert.deepEqual(await response.walkingDistanceRepository.listWalkingDistances({ userId: "usr_me" }), []);
      assert.equal((await response.walkingDistanceRepository.listWalkingDistances({ userId: "usr_partner" })).length, 1);
    });
  });

  describe("先週の確定", () => {
    const mondayMembership = {
      listMemberships: [{
        userAId: "usr_me",
        userBId: "usr_partner",
        pairedAt: "2026-12-01T00:00:00.000Z",
        unpairedAt: null,
      }],
    };

    it("ケース1：月曜 11:59 で前週の歩行距離を保存したとき、200 で保存することを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-22",
        body: validBody,
        now: new Date("2026-12-28T02:59:00.000Z"),
      });
      assert.equal(response.status, 200);
    });

    it("ケース2：月曜 12:00 で前週の歩行距離を保存したとき、409 WEEKLY_RESULT_CLOSED を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-22",
        body: validBody,
        now: new Date("2026-12-28T03:00:00.000Z"),
      });
      assert.equal(response.status, 409);
      assert.equal(response.body.code, "WEEKLY_RESULT_CLOSED");
    });

    it("ケース3：1人だけ月曜の距離を送ったとき、先週の勝敗を確定しないことを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: validBody,
        now: new Date("2026-12-28T02:00:00.000Z"),
        weeklySeed: mondayMembership,
      });
      assert.equal(response.status, 200);
      assert.equal(await response.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" }), null);
    });

    it("ケース4：2人目が月曜の距離を送ったとき、先週の勝敗を確定して保存することを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: validBody,
        now: new Date("2026-12-28T02:00:00.000Z"),
        weeklySeed: mondayMembership,
        seed: {
          mapWalkingDistancesByUserId: {
            usr_me: [{ recordedDate: "2026-12-22", distanceKm: 5, source: "healthkit", updatedAt: "2026-12-22T00:00:00.000Z" }],
            usr_partner: [
              { recordedDate: "2026-12-22", distanceKm: 3, source: "healthkit", updatedAt: "2026-12-22T00:00:00.000Z" },
              { recordedDate: "2026-12-28", distanceKm: 1, source: "healthkit", updatedAt: "2026-12-28T00:00:00.000Z" },
            ],
          },
        },
      });
      assert.equal(response.status, 200);
      assert.equal((await response.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" }))?.weeklyResult, "me");
      assert.equal((await response.weeklyResultRepository.findResult({ userId: "usr_partner", weekStartDate: "2026-12-21" }))?.weeklyResult, "partner");
    });

    it("ケース5：勝敗が確定したあと 12:00 前でも前週の歩行距離を保存したとき、409 WEEKLY_RESULT_CLOSED を返すことを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-22",
        body: validBody,
        now: new Date("2026-12-28T02:00:00.000Z"),
        weeklySeed: {
          listResults: [{
            userId: "usr_me",
            partnerUserId: "usr_partner",
            weekStartDate: "2026-12-21",
            weekEndDate: "2026-12-27",
            meDistanceKm: 5,
            partnerDistanceKm: 3,
            weeklyResult: "me",
            listDistanceSeries: [],
            confirmedAt: "2026-12-28T01:00:00.000Z",
          }],
        },
      });
      assert.equal(response.status, 409);
      assert.equal(response.body.code, "WEEKLY_RESULT_CLOSED");
    });
  });

  describe("旅チャレンジの累計", () => {
    const startedTravel = {
      listUsers: [{ userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" }],
      mapTravelStatesByScopeId: {
        pair_01: [{
          scopeId: "pair_01",
          courseId: "kanto" as const,
          status: "in_progress" as const,
          displayed: true,
          startedAt: "2026-12-28T20:15:00+09:00",
          mapDistanceKmByUserId: {},
        }],
      },
    };

    it("ケース1：歩行距離が同じ日の散歩より大きいとき、累計は歩行距離になることを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: { distance_km: 5, source: "healthkit" },
        travelSeed: startedTravel,
        walkSeed: {
          listUsers: [{ userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" }],
          mapWalkSessionsByUserId: { usr_me: [{ startedAt: "2026-12-28T09:00:00+09:00", distanceM: 3000 }] },
        },
      });
      assert.equal(response.status, 200);
      const kanto = (await response.travelChallengeRepository.listTravelStatesByScope({ scopeId: "pair_01" }))[0];
      assert.equal(kanto?.mapDistanceKmByUserId.usr_me, 5);
    });

    it("ケース2：歩行距離が同じ日の散歩より小さいとき、累計は散歩距離のままであることを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: { distance_km: 3, source: "healthkit" },
        travelSeed: startedTravel,
        walkSeed: {
          listUsers: [{ userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" }],
          mapWalkSessionsByUserId: { usr_me: [{ startedAt: "2026-12-28T09:00:00+09:00", distanceM: 5000 }] },
        },
      });
      const kanto = (await response.travelChallengeRepository.listTravelStatesByScope({ scopeId: "pair_01" }))[0];
      assert.equal(kanto?.mapDistanceKmByUserId.usr_me, 5);
    });

    it("ケース3：開始日の歩行距離を累計に含めることを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: { distance_km: 2.5, source: "healthkit" },
        travelSeed: startedTravel,
      });
      const kanto = (await response.travelChallengeRepository.listTravelStatesByScope({ scopeId: "pair_01" }))[0];
      assert.equal(kanto?.mapDistanceKmByUserId.usr_me, 2.5);
    });

    it("ケース4：開始日前日の歩行距離は累計に含めないことを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-27",
        body: { distance_km: 9, source: "healthkit" },
        travelSeed: startedTravel,
      });
      assert.equal(response.status, 200);
      const kanto = (await response.travelChallengeRepository.listTravelStatesByScope({ scopeId: "pair_01" }))[0];
      assert.equal(kanto?.mapDistanceKmByUserId.usr_me ?? 0, 0);
    });

    it("ケース5：歩行距離を上書きして散歩より小さくしたとき、累計は散歩距離に戻ることを確認する", async () => {
      const response = await requestSaveWalkingDistance({
        recordedDate: "2026-12-28",
        body: { distance_km: 1, source: "healthkit" },
        travelSeed: startedTravel,
        seed: {
          mapWalkingDistancesByUserId: {
            usr_me: [{ recordedDate: "2026-12-28", distanceKm: 6, source: "healthkit", updatedAt: "2026-12-28T00:00:00.000Z" }],
          },
        },
        walkSeed: {
          listUsers: [{ userId: "usr_me", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" }],
          mapWalkSessionsByUserId: { usr_me: [{ startedAt: "2026-12-28T09:00:00+09:00", distanceM: 3000 }] },
        },
      });
      const kanto = (await response.travelChallengeRepository.listTravelStatesByScope({ scopeId: "pair_01" }))[0];
      assert.equal(kanto?.mapDistanceKmByUserId.usr_me, 3);
    });
  });
});
