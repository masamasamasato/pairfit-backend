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
});
