import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createWalkSeed, requestListWalks } from "./helpers/walk";

describe("散歩記録一覧取得", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestListWalks(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("新しい順の一覧とサムネイル", () => {
    const inputData1 = {};
    const expectedOutput1 = {
      status: 200,
      listWalks: [
        {
          walk_id: "walk_new",
          title: "皇居外苑",
          started_at: "2026-12-27T06:40:00+09:00",
          ended_at: "2026-12-27T07:22:00+09:00",
          distance_m: 3450,
          duration_sec: 2520,
          spot_count: 1,
          thumbnail_url: "https://cdn.example.com/spots/pair_01/spot_1/photo_01.jpg",
        },
        {
          walk_id: "walk_old",
          title: "代々木公園",
          started_at: "2026-12-20T08:00:00+09:00",
          ended_at: "2026-12-20T08:30:00+09:00",
          distance_m: 2100,
          duration_sec: 1800,
          spot_count: 0,
          thumbnail_url: null,
        },
      ],
    };
    it("ケース1：複数の散歩記録があるとき、新しい順に並びスポット数と写真のサムネイルURLを返すことを確認する", async () => {
      const response = await requestListWalks(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.deepEqual(response.body.walks, expectedOutput1.listWalks);
    });

    const inputData2 = {
      seed: createWalkSeed({
        mapSpotsByScopeId: {
          pair_01: [
            {
              spotId: "spot_video_only",
              pairId: "pair_01",
              createdByUserId: "usr_me",
              name: "動画のみのスポット",
              lat: 35.6798,
              lng: 139.7655,
              memo: null,
              walkId: "walk_new",
              createdAt: "2026-12-27T06:58:00+09:00",
              listPhotoS3Keys: ["spots/pair_01/spot_video_only/a.mp4", "spots/pair_01/spot_video_only/B.MOV"],
            },
          ],
        },
      }),
    };
    const expectedOutput2 = { status: 200, spotCount: 1, thumbnailUrl: null };
    it("ケース2：紐づくスポットのメディアが動画（.mp4/.MOV）のみのとき、spot_count を保ち thumbnail_url が null であることを確認する", async () => {
      const response = await requestListWalks(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.walks[0].spot_count, expectedOutput2.spotCount);
      assert.equal(response.body.walks[0].thumbnail_url, expectedOutput2.thumbnailUrl);
    });

    const inputData3 = { seed: createWalkSeed({ mapWalkSessionsByUserId: {} }) };
    const expectedOutput3 = { status: 200, count: 0 };
    it("ケース3：散歩記録が0件のとき、空配列を返すことを確認する", async () => {
      const response = await requestListWalks(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.walks.length, expectedOutput3.count);
    });
  });

  describe("未連携スコープと他ユーザー分離", () => {
    const inputData1 = {
      userId: "usr_solo",
      seed: createWalkSeed({
        listUsers: [
          { userId: "usr_me", name: "まさと", gender: "male", colorCode: "#3A668C", heightCm: 170, targetWeightKg: 60, pairId: "pair_01" },
          { userId: "usr_solo", name: "けんた", gender: "male", colorCode: "#3D6E5E", heightCm: 175, targetWeightKg: 68, pairId: null },
        ],
        mapWalkSessionsByUserId: {
          usr_me: [{ walkId: "walk_me", startedAt: "2026-12-27T06:40:00+09:00", distanceM: 3000, durationSec: 2000 }],
          usr_solo: [{ walkId: "walk_solo", startedAt: "2026-12-28T07:00:00+09:00", distanceM: 1500, durationSec: 1000 }],
        },
        mapSpotsByScopeId: {
          pair_01: [{
            spotId: "spot_pair01", pairId: "pair_01", createdByUserId: "usr_me", name: "他ペア", lat: 35.68, lng: 139.76, memo: null,
            walkId: "walk_solo", createdAt: "2026-12-28T07:10:00+09:00", listPhotoS3Keys: ["spots/pair_01/spot_pair01/other.jpg"],
          }],
          usr_solo: [{
            spotId: "spot_solo", pairId: "usr_solo", createdByUserId: "usr_solo", name: "自分", lat: 35.68, lng: 139.76, memo: null,
            walkId: "walk_solo", createdAt: "2026-12-28T07:10:00+09:00", listPhotoS3Keys: ["spots/usr_solo/spot_solo/solo.jpg"],
          }],
        },
      }),
    };
    const expectedOutput1 = {
      status: 200,
      listWalkIds: ["walk_solo"],
      spotCount: 1,
      thumbnailUrl: "https://cdn.example.com/spots/usr_solo/spot_solo/solo.jpg",
    };
    it("ケース1：未連携（pairId: null）のとき、本人の散歩と本人スコープのスポットだけを返し他ユーザー・他ペアが混ざらないことを確認する", async () => {
      const response = await requestListWalks(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.deepEqual(
        response.body.walks.map((item: { walk_id: string }) => item.walk_id),
        expectedOutput1.listWalkIds,
      );
      assert.equal(response.body.walks[0].spot_count, expectedOutput1.spotCount);
      assert.equal(response.body.walks[0].thumbnail_url, expectedOutput1.thumbnailUrl);
    });

    const inputData2 = {
      userId: "usr_me",
      seed: createWalkSeed({
        mapSpotsByScopeId: {
          pair_01: [
            {
              spotId: "spot_video_first",
              pairId: "pair_01",
              createdByUserId: "usr_me",
              name: "動画スポット",
              lat: 35.68,
              lng: 139.76,
              memo: null,
              walkId: "walk_new",
              createdAt: "2026-12-28T07:10:00+09:00",
              listPhotoS3Keys: ["spots/pair_01/spot_video_first/clip.mp4"],
            },
            {
              spotId: "spot_photo_second",
              pairId: "pair_01",
              createdByUserId: "usr_me",
              name: "写真スポット",
              lat: 35.681,
              lng: 139.761,
              memo: null,
              walkId: "walk_new",
              createdAt: "2026-12-28T07:20:00+09:00",
              listPhotoS3Keys: ["spots/pair_01/spot_photo_second/photo.jpg"],
            },
          ],
        },
      }),
    };
    const expectedOutput2 = {
      status: 200,
      spotCount: 2,
      thumbnailUrl: "https://cdn.example.com/spots/pair_01/spot_photo_second/photo.jpg",
    };
    it("ケース2：複数スポットが紐づき先頭が動画のみのとき、spot_count=2 かつ後続スポットの写真がサムネイルになることを確認する", async () => {
      const response = await requestListWalks(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.walks[0].spot_count, expectedOutput2.spotCount);
      assert.equal(response.body.walks[0].thumbnail_url, expectedOutput2.thumbnailUrl);
    });
  });
});
