import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestDeleteWalk } from "./helpers/walk";

describe("散歩記録削除", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, walkId: "walk_new" };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestDeleteWalk(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("散歩削除と旅距離減算・認可", () => {
    const inputData1 = { walkId: "walk_new" }; // 5000m - 3450m = 1550m
    const expectedOutput1 = { status: 204, body: undefined, remainingTravelM: 1550, spotWalkId: null };
    it("ケース1：本人の散歩記録を削除したとき、204 を返し旅チャレンジ累計距離から差し引くことを確認する", async () => {
      const response = await requestDeleteWalk(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body, expectedOutput1.body);
      assert.equal(response.repository.mapTravelDeltaMByUserId.get("usr_me"), expectedOutput1.remainingTravelM);
      const listWalks = await response.repository.listWalkSessions({ userId: "usr_me" });
      assert.equal(listWalks.some((walk) => walk.walkId === "walk_new"), false);
      const listSpots = await response.repository.listSpotsByScope({ scopeId: "pair_01" });
      assert.equal(listSpots.some((spot) => spot.spotId === "spot_1"), true);
      assert.equal(listSpots.find((spot) => spot.spotId === "spot_1")?.walkId, expectedOutput1.spotWalkId);
    });

    const inputData2 = { walkId: "walk_missing" };
    const expectedOutput2 = { status: 404, code: "WALK_NOT_FOUND" };
    it("ケース2：存在しない散歩IDを指定したとき、404 WALK_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestDeleteWalk(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { userId: "usr_other", walkId: "walk_new" }; // 他ユーザーの散歩ID
    const expectedOutput3 = { status: 404, code: "WALK_NOT_FOUND" };
    it("ケース3：他ユーザーの散歩IDを指定したとき、削除できず 404 WALK_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestDeleteWalk(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
      const listMeWalks = await response.repository.listWalkSessions({ userId: "usr_me" });
      assert.equal(listMeWalks.some((walk) => walk.walkId === "walk_new"), true);
    });

    const inputData4 = { walkId: "" }; // 仕様確認中：OpenAPIのdeleteWalkに400応答が未記載
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース4：散歩IDが空のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestDeleteWalk(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });

    const legacyStartedAt = "2026-12-21T07:00:00+09:00";
    const inputData5 = {
      userId: "usr_solo_1",
      walkId: legacyStartedAt, // walkId のない旧形式の記録。別ソロの記録と開始日時が同じ
      seed: {
        listUsers: [
          { userId: "usr_solo_1", name: "まさと", gender: "male" as const, colorCode: "#3A668C" as const, heightCm: 170, targetWeightKg: 60, pairId: null },
          { userId: "usr_solo_2", name: "たかし", gender: "male" as const, colorCode: "#3A668C" as const, heightCm: 175, targetWeightKg: 68, pairId: null },
        ],
        mapWalkSessionsByUserId: {
          usr_solo_1: [{ startedAt: legacyStartedAt, distanceM: 1000 }],
          usr_solo_2: [{ startedAt: legacyStartedAt, distanceM: 1200 }],
        },
        mapSpotsByScopeId: {
          usr_solo_1: [{ spotId: "spot_solo_1", pairId: "usr_solo_1", createdByUserId: "usr_solo_1", name: "ソロ1のスポット", lat: 35.68, lng: 139.76, memo: null, walkId: legacyStartedAt, createdAt: legacyStartedAt, listPhotoS3Keys: [] }],
          usr_solo_2: [{ spotId: "spot_solo_2", pairId: "usr_solo_2", createdByUserId: "usr_solo_2", name: "ソロ2のスポット", lat: 35.69, lng: 139.77, memo: null, walkId: legacyStartedAt, createdAt: legacyStartedAt, listPhotoS3Keys: [] }],
        },
      },
    };
    const expectedOutput5 = { status: 204, mySpotWalkId: null, otherSpotWalkId: legacyStartedAt };
    it("ケース5：開始日時が同じ旧形式の散歩を削除したとき、本人のスポットだけ紐づけを外し別ユーザーのスポットは残すことを確認する", async () => {
      const response = await requestDeleteWalk(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      const listMySpots = await response.repository.listSpotsByScope({ scopeId: "usr_solo_1" });
      assert.equal(listMySpots[0]?.walkId, expectedOutput5.mySpotWalkId);
      const listOtherSpots = await response.repository.listSpotsByScope({ scopeId: "usr_solo_2" });
      assert.equal(listOtherSpots[0]?.walkId, expectedOutput5.otherSpotWalkId);
    });

    const inputData6 = {
      userId: "usr_me",
      walkId: legacyStartedAt, // 同じペアのパートナーも同じ開始日時の旧形式の記録を持つ
      seed: {
        listUsers: [
          { userId: "usr_me", name: "まさと", gender: "male" as const, colorCode: "#3A668C" as const, heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
          { userId: "usr_partner", name: "はるか", gender: "female" as const, colorCode: "#C25934" as const, heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
        ],
        mapWalkSessionsByUserId: {
          usr_me: [{ startedAt: legacyStartedAt, distanceM: 1000 }],
          usr_partner: [{ startedAt: legacyStartedAt, distanceM: 1200 }],
        },
        mapSpotsByScopeId: {
          pair_01: [{ spotId: "spot_pair", pairId: "pair_01", createdByUserId: "usr_partner", name: "ペアのスポット", lat: 35.68, lng: 139.76, memo: null, walkId: legacyStartedAt, createdAt: legacyStartedAt, listPhotoS3Keys: [] }],
          usr_me: [{ spotId: "spot_me", pairId: "usr_me", createdByUserId: "usr_me", name: "本人のスポット", lat: 35.69, lng: 139.77, memo: null, walkId: legacyStartedAt, createdAt: legacyStartedAt, listPhotoS3Keys: [] }],
        },
      },
    };
    const expectedOutput6 = { status: 204, pairSpotWalkId: legacyStartedAt, mySpotWalkId: null, partnerWalkCount: 1 };
    it("ケース6：パートナーが同じ開始日時の旧形式の散歩を持つとき、共有ペアのスポットと相手の散歩は残り本人の個人スコープの紐づけだけ外れることを確認する", async () => {
      const response = await requestDeleteWalk(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      const listPairSpots = await response.repository.listSpotsByScope({ scopeId: "pair_01" });
      assert.equal(listPairSpots[0]?.walkId, expectedOutput6.pairSpotWalkId);
      const listMySpots = await response.repository.listSpotsByScope({ scopeId: "usr_me" });
      assert.equal(listMySpots[0]?.walkId, expectedOutput6.mySpotWalkId);
      const listPartnerWalks = await response.repository.listWalkSessions({ userId: "usr_partner" });
      assert.equal(listPartnerWalks.length, expectedOutput6.partnerWalkCount);
    });
  });

  describe("確定後の先週結果", () => {
    const saved = {
      userId: "usr_me",
      partnerUserId: "usr_partner",
      weekStartDate: "2026-12-21",
      weekEndDate: "2026-12-27",
      meDistanceKm: 5,
      partnerDistanceKm: 3,
      weeklyResult: "me" as const,
      listDistanceSeries: [],
      confirmedAt: "2026-12-28T03:00:00.000Z",
    };

    it("ケース1：勝敗の確定後に散歩を削除したとき、保存済みの先週結果が変わらないことを確認する", async () => {
      const response = await requestDeleteWalk({
        walkId: "walk_new",
        weeklySeed: { listResults: [saved] },
      });
      assert.equal(response.status, 204);
      assert.equal((await response.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" }))?.meDistanceKm, 5);
    });

    it("ケース2：月曜 12:00 以降で誰もホームを開いていなくても、前週の散歩削除は成功することを確認する", async () => {
      const response = await requestDeleteWalk({
        walkId: "walk_new",
        now: new Date("2026-12-28T03:00:00.000Z"),
      });
      assert.equal(response.status, 204);
      const listWalks = await response.repository.listWalkSessions({ userId: "usr_me" });
      assert.equal(listWalks.some((walk) => walk.walkId === "walk_new"), false);
    });

    it("ケース3：月曜 12:00 以降でホームを開く前に前週の散歩を削除したとき、削除前の距離で勝敗を保存することを確認する", async () => {
      const response = await requestDeleteWalk({
        walkId: "walk_new",
        now: new Date("2026-12-28T03:00:00.000Z"),
        weeklySeed: {
          listMemberships: [{
            userAId: "usr_me",
            userBId: "usr_partner",
            pairedAt: "2026-12-01T00:00:00.000Z",
            unpairedAt: null,
          }],
        },
        walkingSeed: {
          mapWalkingDistancesByUserId: {
            usr_partner: [{ recordedDate: "2026-12-22", distanceKm: 3, source: "healthkit", updatedAt: "2026-12-22T00:00:00.000Z" }],
          },
        },
      });
      assert.equal(response.status, 204);
      const saved = await response.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" });
      assert.equal(saved?.weeklyResult, "me");
      assert.equal(saved?.meDistanceKm, 3.5);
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
          startedAt: "2026-12-01T00:00:00+09:00",
          mapDistanceKmByUserId: { usr_me: 5.55 },
        }],
      },
    };

    it("ケース1：散歩を消しても同じ日の歩行距離の方が大きいとき、累計は歩行距離のままであることを確認する", async () => {
      const response = await requestDeleteWalk({
        walkId: "walk_new",
        travelSeed: startedTravel,
        walkingSeed: {
          mapWalkingDistancesByUserId: {
            usr_me: [{ recordedDate: "2026-12-27", distanceKm: 5, source: "healthkit", updatedAt: "2026-12-27T00:00:00.000Z" }],
          },
        },
      });
      assert.equal(response.status, 204);
      const kanto = (await response.travelChallengeRepository.listTravelStatesByScope({ scopeId: "pair_01" }))[0];
      // 残る散歩は 12/20 の 2.1km。12/27 は歩行距離 5km
      assert.equal(kanto?.mapDistanceKmByUserId.usr_me, 7.1);
    });

    it("ケース2：散歩を消して同じ日の散歩合計が歩行距離を下回ったとき、累計は歩行距離になることを確認する", async () => {
      const response = await requestDeleteWalk({
        walkId: "walk_new",
        travelSeed: startedTravel,
        walkingSeed: {
          mapWalkingDistancesByUserId: {
            usr_me: [{ recordedDate: "2026-12-27", distanceKm: 2, source: "healthkit", updatedAt: "2026-12-27T00:00:00.000Z" }],
          },
        },
      });
      const kanto = (await response.travelChallengeRepository.listTravelStatesByScope({ scopeId: "pair_01" }))[0];
      assert.equal(kanto?.mapDistanceKmByUserId.usr_me, 4.1);
    });

    it("ケース3：歩行距離がなく散歩を消したとき、累計は残った散歩距離であることを確認する", async () => {
      const response = await requestDeleteWalk({ walkId: "walk_new", travelSeed: startedTravel });
      const kanto = (await response.travelChallengeRepository.listTravelStatesByScope({ scopeId: "pair_01" }))[0];
      assert.equal(kanto?.mapDistanceKmByUserId.usr_me, 2.1);
    });
  });
});
