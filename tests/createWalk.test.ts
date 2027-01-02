import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createWalkSeed, requestCreateWalk } from "./helpers/walk";

const VALID_WALK_BODY = {
  title: "隅田川テラス",
  started_at: "2026-12-28T07:00:00+09:00",
  ended_at: "2026-12-28T07:36:30+09:00",
  distance_m: 3000,
  duration_sec: 2190,
  route_geojson: { type: "LineString", coordinates: [[139.78, 35.69], [139.79, 35.70]] },
  spot_ids: ["spot_1"],
};

describe("散歩記録登録", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, body: VALID_WALK_BODY };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestCreateWalk(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("登録・平均ペース・旅チャレンジ加算", () => {
    const inputData1 = { body: VALID_WALK_BODY }; // 3000m / 2190s = 730 sec/km
    // spot_1 は既存の walk_new に紐づいているため、新しい散歩へは移動しない
    const expectedOutput1 = { status: 201, walk_id: "walk_created_01", average_pace_sec_per_km: 730, spot_count: 0, travelDeltaM: 3000, spotWalkId: "walk_new" };
    it("ケース1：有効な散歩記録を登録したとき、201 と平均ペースを返しスポット紐づけと旅距離加算を行うことを確認する", async () => {
      const response = await requestCreateWalk(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.walk_id, expectedOutput1.walk_id);
      assert.equal(response.body.average_pace_sec_per_km, expectedOutput1.average_pace_sec_per_km);
      assert.equal(response.body.spot_count, expectedOutput1.spot_count);
      assert.equal(response.repository.mapTravelDeltaMByUserId.get("usr_me"), expectedOutput1.travelDeltaM);
      const listSpots = await response.repository.listSpotsByScope({ scopeId: "pair_01" });
      assert.equal(listSpots.find((spot) => spot.spotId === "spot_1")?.walkId, expectedOutput1.spotWalkId);
    });

    const inputData3 = { body: { ...VALID_WALK_BODY, spot_ids: ["spot_free"] } }; // 未紐づけのスポット
    const expectedOutput3 = { status: 201, spot_count: 1, spotWalkId: "walk_created_01" };
    it("ケース3：まだどの散歩にも紐づいていないスポットを指定したとき、新しい散歩に紐づくことを確認する", async () => {
      const response = await requestCreateWalk({
        ...inputData3,
        seed: createWalkSeed({
          mapSpotsByScopeId: {
            pair_01: [{
              spotId: "spot_free", pairId: "pair_01", createdByUserId: "usr_me", name: "未紐づけ", lat: 35.68, lng: 139.76, memo: null,
              walkId: null, createdAt: "2026-12-28T07:10:00+09:00", listPhotoS3Keys: [],
            }],
          },
        }),
      });
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.spot_count, expectedOutput3.spot_count);
      const listSpots = await response.repository.listSpotsByScope({ scopeId: "pair_01" });
      assert.equal(listSpots.find((spot) => spot.spotId === "spot_free")?.walkId, expectedOutput3.spotWalkId);
    });

    const inputData2 = { body: { ...VALID_WALK_BODY, distance_m: 0, duration_sec: 0, spot_ids: [] } }; // 距離 0m の境界値
    const expectedOutput2 = { status: 201, average_pace_sec_per_km: null };
    it("ケース2：距離が 0m のとき、平均ペースが null であることを確認する", async () => {
      const response = await requestCreateWalk(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.average_pace_sec_per_km, expectedOutput2.average_pace_sec_per_km);
    });
  });

  describe("入力値の検証", () => {
    const inputData1 = { body: { ...VALID_WALK_BODY, ended_at: "2026-12-28T06:59:59+09:00" } }; // 終了が開始より前
    const expectedOutput1 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース1：終了日時が開始日時より前のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateWalk(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { body: { ...VALID_WALK_BODY, distance_m: -1 } }; // 負の距離
    const expectedOutput2 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース2：距離が負の値のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateWalk(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { body: { ...VALID_WALK_BODY, route_geojson: { type: "Point", coordinates: [139.7, 35.6] } } }; // LineString 以外
    const expectedOutput3 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース3：route_geojson が LineString でないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateWalk(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
    });

    const inputData4 = { body: { ...VALID_WALK_BODY, route_geojson: { type: "LineString", coordinates: [[139.78, 35.69], [181, 35.6]] } } }; // 2点のうち1点の経度が範囲外
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース4：座標が緯度経度の範囲外のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateWalk(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });

    const inputData5 = { body: { ...VALID_WALK_BODY, started_at: "2026-12-28" } }; // 時刻・タイムゾーンなし
    const expectedOutput5 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース5：開始日時がタイムゾーン付き RFC 3339 形式でないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateWalk(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      assert.equal(response.body.code, expectedOutput5.code);
    });

    const inputData6 = { body: { ...VALID_WALK_BODY, started_at: "2026-02-30T07:00:00+09:00" } }; // 存在しない暦日
    const expectedOutput6 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース6：存在しない暦日（2026-02-30）を指定したとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateWalk(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      assert.equal(response.body.code, expectedOutput6.code);
    });

    const inputData7 = { body: { ...VALID_WALK_BODY, route_geojson: { type: "LineString", coordinates: [[139.78, 35.69]] } } }; // 座標1点（境界未満）
    const expectedOutput7 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース7：LineString の座標が1点だけのとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateWalk(inputData7);
      assert.equal(response.status, expectedOutput7.status);
      assert.equal(response.body.code, expectedOutput7.code);
    });

    const inputData8 = {
      body: {
        started_at: "2026-12-29T07:00:00+09:00",
        ended_at: "2026-12-29T07:30:00+09:00",
        distance_m: 1,
        duration_sec: 1e308,
        route_geojson: { type: "LineString", coordinates: [[139.76, 35.68], [139.77, 35.68]] },
      },
    };
    const expectedOutput8 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース8：duration_sec が安全な整数範囲を超えるとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestCreateWalk(inputData8);
      assert.equal(response.status, expectedOutput8.status);
      assert.equal(response.body.code, expectedOutput8.code);
    });
  });

  describe("先週の確定後の登録拒否", () => {
    const lastWeekWalk = {
      ...VALID_WALK_BODY,
      started_at: "2026-12-22T07:00:00+09:00",
      ended_at: "2026-12-22T07:36:30+09:00",
    };

    it("ケース1：月曜 11:59 で前週の散歩を登録したとき、201 を返すことを確認する", async () => {
      const response = await requestCreateWalk({
        body: lastWeekWalk,
        now: new Date("2026-12-28T02:59:00.000Z"),
      });
      assert.equal(response.status, 201);
    });

    it("ケース2：月曜 12:00 で前週の散歩を登録したとき、409 WEEKLY_RESULT_CLOSED を返すことを確認する", async () => {
      const response = await requestCreateWalk({
        body: lastWeekWalk,
        now: new Date("2026-12-28T03:00:00.000Z"),
      });
      assert.equal(response.status, 409);
      assert.equal(response.body.code, "WEEKLY_RESULT_CLOSED");
    });

    it("ケース3：勝敗が確定したあとで前週の散歩を登録したとき、409 WEEKLY_RESULT_CLOSED を返すことを確認する", async () => {
      const response = await requestCreateWalk({
        body: lastWeekWalk,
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

    it("ケース4：1人だけ月曜の散歩を登録したとき、先週の勝敗を確定しないことを確認する", async () => {
      const response = await requestCreateWalk({
        body: VALID_WALK_BODY,
        now: new Date("2026-12-28T02:00:00.000Z"),
        weeklySeed: {
          listMemberships: [{
            userAId: "usr_me",
            userBId: "usr_partner",
            pairedAt: "2026-12-01T00:00:00.000Z",
            unpairedAt: null,
          }],
        },
      });
      assert.equal(response.status, 201);
      assert.equal(await response.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" }), null);
    });

    it("ケース5：2人目が月曜の散歩を登録したとき、先週の勝敗を確定して保存することを確認する", async () => {
      const response = await requestCreateWalk({
        body: VALID_WALK_BODY,
        now: new Date("2026-12-28T02:00:00.000Z"),
        weeklySeed: {
          listMemberships: [{
            userAId: "usr_me",
            userBId: "usr_partner",
            pairedAt: "2026-12-01T00:00:00.000Z",
            unpairedAt: null,
          }],
        },
        seed: createWalkSeed({
          listUsers: [
            { userId: "usr_me", name: "まさと", gender: "male", colorCode: "#3A668C", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
            { userId: "usr_partner", name: "はるか", gender: "female", colorCode: "#B85572", heightCm: 158, targetWeightKg: 50, pairId: "pair_01" },
          ],
          mapWalkSessionsByUserId: {
            usr_me: [{
              walkId: "walk_last",
              title: "前週",
              startedAt: "2026-12-22T07:00:00+09:00",
              endedAt: "2026-12-22T07:30:00+09:00",
              distanceM: 5000,
              durationSec: 1800,
              routeGeojson: { type: "LineString", coordinates: [[139.75, 35.68], [139.76, 35.68]] },
            }],
            usr_partner: [{
              walkId: "walk_partner_monday",
              title: "月曜",
              startedAt: "2026-12-28T07:00:00+09:00",
              endedAt: "2026-12-28T07:20:00+09:00",
              distanceM: 3000,
              durationSec: 1200,
              routeGeojson: { type: "LineString", coordinates: [[139.75, 35.68], [139.76, 35.68]] },
            }],
          },
        }),
      });
      assert.equal(response.status, 201);
      assert.equal((await response.weeklyResultRepository.findResult({ userId: "usr_me", weekStartDate: "2026-12-21" }))?.weeklyResult, "me");
    });
  });

  describe("旅チャレンジの累計", () => {
    const emptyWalkSeed = createWalkSeed({ mapWalkSessionsByUserId: { usr_me: [] } });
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

    it("ケース1：同じ日の歩行距離が散歩より大きいとき、累計は歩行距離のままであることを確認する", async () => {
      const response = await requestCreateWalk({
        body: { ...VALID_WALK_BODY, distance_m: 3000, spot_ids: [] },
        seed: emptyWalkSeed,
        travelSeed: startedTravel,
        walkingSeed: {
          mapWalkingDistancesByUserId: {
            usr_me: [{ recordedDate: "2026-12-28", distanceKm: 5, source: "healthkit", updatedAt: "2026-12-28T00:00:00.000Z" }],
          },
        },
      });
      assert.equal(response.status, 201);
      const kanto = (await response.travelChallengeRepository.listTravelStatesByScope({ scopeId: "pair_01" }))[0];
      assert.equal(kanto?.mapDistanceKmByUserId.usr_me, 5);
    });

    it("ケース2：同じ日の散歩が歩行距離より大きいとき、累計は散歩距離になることを確認する", async () => {
      const response = await requestCreateWalk({
        body: { ...VALID_WALK_BODY, distance_m: 5000, duration_sec: 3600, spot_ids: [] },
        seed: emptyWalkSeed,
        travelSeed: startedTravel,
        walkingSeed: {
          mapWalkingDistancesByUserId: {
            usr_me: [{ recordedDate: "2026-12-28", distanceKm: 3, source: "healthkit", updatedAt: "2026-12-28T00:00:00.000Z" }],
          },
        },
      });
      const kanto = (await response.travelChallengeRepository.listTravelStatesByScope({ scopeId: "pair_01" }))[0];
      assert.equal(kanto?.mapDistanceKmByUserId.usr_me, 5);
    });

    it("ケース3：開始日の日本時間 0 時の散歩を累計に含めることを確認する", async () => {
      const response = await requestCreateWalk({
        body: { ...VALID_WALK_BODY, started_at: "2026-12-28T00:00:00+09:00", ended_at: "2026-12-28T00:20:00+09:00", distance_m: 1000, duration_sec: 1200, spot_ids: [] },
        seed: emptyWalkSeed,
        travelSeed: startedTravel,
      });
      const kanto = (await response.travelChallengeRepository.listTravelStatesByScope({ scopeId: "pair_01" }))[0];
      assert.equal(kanto?.mapDistanceKmByUserId.usr_me, 1);
    });

    it("ケース4：開始日前日の散歩は累計に含めないことを確認する", async () => {
      const response = await requestCreateWalk({
        body: { ...VALID_WALK_BODY, started_at: "2026-12-27T23:59:59.999+09:00", ended_at: "2026-12-28T00:10:00+09:00", distance_m: 1000, duration_sec: 600, spot_ids: [] },
        seed: emptyWalkSeed,
        travelSeed: startedTravel,
        now: new Date("2026-12-28T09:00:00+09:00"),
      });
      assert.equal(response.status, 201);
      const kanto = (await response.travelChallengeRepository.listTravelStatesByScope({ scopeId: "pair_01" }))[0];
      assert.equal(kanto?.mapDistanceKmByUserId.usr_me, 0);
    });
  });
});
