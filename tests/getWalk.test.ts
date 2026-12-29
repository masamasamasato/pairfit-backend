import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createWalkSeed, requestGetWalk } from "./helpers/walk";

describe("散歩詳細取得", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, walkId: "walk_new" };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestGetWalk(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("散歩詳細の取得と認可", () => {
    const inputData1 = { walkId: "walk_new" }; // 3450m / 2520s = 730 sec/km
    const expectedOutput1 = {
      status: 200,
      walk_id: "walk_new",
      average_pace_sec_per_km: 730,
      spot_count: 1,
      routeGeojson: { type: "LineString", coordinates: [[139.75, 35.68], [139.76, 35.68]] },
      listMedia: [
        { s3_key: "spots/pair_01/spot_1/video_01.mp4", media_type: "video", url: "https://cdn.example.com/spots/pair_01/spot_1/video_01.mp4" },
        { s3_key: "spots/pair_01/spot_1/photo_01.jpg", media_type: "photo", url: "https://cdn.example.com/spots/pair_01/spot_1/photo_01.jpg" },
      ],
    };
    it("ケース1：本人の散歩IDを指定したとき、平均ペースと紐づくスポット詳細を返すことを確認する", async () => {
      const response = await requestGetWalk(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.walk_id, expectedOutput1.walk_id);
      assert.equal(response.body.average_pace_sec_per_km, expectedOutput1.average_pace_sec_per_km);
      assert.equal(response.body.spot_count, expectedOutput1.spot_count);
      assert.deepEqual(response.body.route_geojson, expectedOutput1.routeGeojson);
      assert.deepEqual(response.body.spots[0].media, expectedOutput1.listMedia);
    });

    const inputData2 = { walkId: "walk_missing" };
    const expectedOutput2 = { status: 404, code: "WALK_NOT_FOUND" };
    it("ケース2：存在しない散歩IDを指定したとき、404 WALK_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestGetWalk(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { userId: "usr_other", walkId: "walk_new" }; // 他ユーザーの散歩ID
    const expectedOutput3 = { status: 404, code: "WALK_NOT_FOUND" };
    it("ケース3：他ユーザーの散歩IDを指定したとき、閲覧できず 404 WALK_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestGetWalk(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
    });

    const inputData4 = { walkId: "   " }; // 仕様確認中：OpenAPIのgetWalkに400応答が未記載
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース4：散歩IDが空のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestGetWalk(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });

    const inputData5 = {
      userId: "usr_me",
      walkId: "walk_new",
      seed: createWalkSeed({
        mapSpotsByScopeId: {
          pair_01: [
            {
              spotId: "spot_target",
              pairId: "pair_01",
              createdByUserId: "usr_me",
              name: "対象散歩のスポット",
              lat: 35.68,
              lng: 139.76,
              memo: null,
              walkId: "walk_new",
              createdAt: "2026-12-27T07:00:00+09:00",
              listPhotoS3Keys: [],
            },
            {
              spotId: "spot_other_walk",
              pairId: "pair_01",
              createdByUserId: "usr_me",
              name: "別散歩のスポット",
              lat: 35.681,
              lng: 139.761,
              memo: null,
              walkId: "walk_old",
              createdAt: "2026-12-20T08:10:00+09:00",
              listPhotoS3Keys: [],
            },
          ],
          pair_other: [
            {
              spotId: "spot_other_pair",
              pairId: "pair_other",
              createdByUserId: "usr_other",
              name: "他ペアのスポット",
              lat: 35.682,
              lng: 139.762,
              memo: null,
              walkId: "walk_new",
              createdAt: "2026-12-27T07:00:00+09:00",
              listPhotoS3Keys: [],
            },
          ],
        },
      }),
    };
    const expectedOutput5 = { status: 200, spotIds: ["spot_target"] };
    it("ケース5：同じ walk_id を持つ他ペアのスポットや同ペアの別散歩スポットが混入しないことを確認する", async () => {
      const response = await requestGetWalk(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      assert.deepEqual(response.body.spots.map((s: { spot_id: string }) => s.spot_id), expectedOutput5.spotIds);
    });

    const inputData6 = {
      userId: "usr_solo",
      walkId: "walk_solo",
      seed: createWalkSeed({
        listUsers: [
          { userId: "usr_me", name: "まさと", gender: "male", colorCode: "#3A668C", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
          { userId: "usr_solo", name: "けんた", gender: "male", colorCode: "#3D6E5E", heightCm: 175, targetWeightKg: 68, pairId: null },
        ],
        mapWalkSessionsByUserId: {
          usr_solo: [{ walkId: "walk_solo", startedAt: "2026-12-28T07:00:00+09:00", distanceM: 1500, durationSec: 1000 }],
        },
        mapSpotsByScopeId: {
          usr_solo: [{
            spotId: "spot_solo", pairId: "usr_solo", createdByUserId: "usr_solo", name: "自分", lat: 35.68, lng: 139.76, memo: null,
            walkId: "walk_solo", createdAt: "2026-12-28T07:10:00+09:00", listPhotoS3Keys: [],
          }],
          pair_01: [{
            spotId: "spot_pair01", pairId: "pair_01", createdByUserId: "usr_me", name: "他ペア", lat: 35.68, lng: 139.76, memo: null,
            walkId: "walk_solo", createdAt: "2026-12-28T07:10:00+09:00", listPhotoS3Keys: [],
          }],
        },
      }),
    };
    const expectedOutput6 = { status: 200, spotIds: ["spot_solo"] };
    it("ケース6：未連携（pairId: null）のとき、本人スコープのスポットだけを返し他ペアの同じ walk_id のスポットが混入しないことを確認する", async () => {
      const response = await requestGetWalk(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      assert.deepEqual(response.body.spots.map((spot: { spot_id: string }) => spot.spot_id), expectedOutput6.spotIds);
    });

    const inputData7 = {}; // パスパラメータなし（仕様確認中：OpenAPIのgetWalkに400応答が未記載）
    const expectedOutput7 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース7：散歩IDのパスパラメータがないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestGetWalk(inputData7);
      assert.equal(response.status, expectedOutput7.status);
      assert.equal(response.body.code, expectedOutput7.code);
    });

    const inputData8 = { walkId: 123 }; // 文字列でない散歩ID（仕様確認中：OpenAPIのgetWalkに400応答が未記載）
    const expectedOutput8 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース8：散歩IDが文字列でないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestGetWalk(inputData8);
      assert.equal(response.status, expectedOutput8.status);
      assert.equal(response.body.code, expectedOutput8.code);
    });
  });
});
