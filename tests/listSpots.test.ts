import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createSpotSeed, requestListSpots } from "./helpers/spot";

describe("スポット一覧取得", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestListSpots(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
    const inputData2 = { userId: "" }; // 空文字の認証情報
    const expectedOutput2 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース2：認証情報のユーザーIDが空文字のとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestListSpots(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

  });

  describe("ペア範囲・未連携ユーザー間の分離と並び順", () => {
    const inputData1 = { userId: "usr_me" };
    const expectedOutput1 = {
      status: 200,
      listSpots: [
        {
          spot_id: "spot_new",
          name: "川沿いのベンチ",
          lat: 35.6798,
          lng: 139.7655,
          memo: "夕焼け",
          walk_id: "walk_2",
          created_by_user_id: "usr_me",
          created_at: "2026-12-27T06:58:00+09:00",
          media: [
            { s3_key: "spots/pair_01/spot_new/photo_01.jpg", media_type: "photo", url: "https://cdn.example.com/spots/pair_01/spot_new/photo_01.jpg" },
            { s3_key: "spots/pair_01/spot_new/clip_01.mp4", media_type: "video", url: "https://cdn.example.com/spots/pair_01/spot_new/clip_01.mp4" },
          ],
        },
        {
          spot_id: "spot_old",
          name: "隅田川の桜並木",
          lat: 35.7101,
          lng: 139.8015,
          memo: "春にお花見",
          walk_id: "walk_1",
          created_by_user_id: "usr_partner",
          created_at: "2026-12-15T16:52:00+09:00",
          media: [],
        },
      ],
    };
    it("ケース1：ペア連携済みのユーザーが取得したとき、自分のペアのスポットだけを新しい順にメディアURL付きで返すことを確認する", async () => {
      const response = await requestListSpots(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.deepEqual(response.body.spots, expectedOutput1.listSpots);
    });

    const inputData2 = { userId: "usr_other" }; // 別ペアのユーザー
    const expectedOutput2 = { status: 200, listSpotIds: ["spot_other"] };
    it("ケース2：別ペアのユーザーが取得したとき、他ペアのスポットが混ざらないことを確認する", async () => {
      const response = await requestListSpots(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.deepEqual(
        response.body.spots.map((item: { spot_id: string }) => item.spot_id),
        expectedOutput2.listSpotIds,
      );
    });

    const soloSeed = createSpotSeed({
      listUsers: [
        { userId: "usr_solo_a", name: "ソロA", gender: "male", colorCode: "#3A668C", heightCm: 170, targetWeightKg: 60, pairId: null },
        { userId: "usr_solo_b", name: "ソロB", gender: "female", colorCode: "#C25934", heightCm: 160, targetWeightKg: 50, pairId: null },
      ],
      mapSpotsByScopeId: {
        usr_solo_a: [{
          spotId: "spot_solo_a", pairId: "usr_solo_a", createdByUserId: "usr_solo_a", name: "Aの場所",
          lat: 35.68, lng: 139.76, memo: null, walkId: null, createdAt: "2026-12-28T09:00:00+09:00", listPhotoS3Keys: [],
        }],
        usr_solo_b: [{
          spotId: "spot_solo_b", pairId: "usr_solo_b", createdByUserId: "usr_solo_b", name: "Bの場所",
          lat: 35.69, lng: 139.77, memo: null, walkId: null, createdAt: "2026-12-28T09:00:00+09:00", listPhotoS3Keys: [],
        }],
        pair_01: [{
          spotId: "spot_pair", pairId: "pair_01", createdByUserId: "usr_me", name: "ペアの場所",
          lat: 35.70, lng: 139.78, memo: null, walkId: null, createdAt: "2026-12-28T09:00:00+09:00", listPhotoS3Keys: [],
        }],
      },
    });
    const inputData3 = { userId: "usr_solo_a", seed: soloSeed };
    const expectedOutput3 = { status: 200, listSpotIds: ["spot_solo_a"] };
    it("ケース3：未連携ユーザーAが取得したとき、未連携ユーザーBや別ペアのスポットが混ざらず本人のみ返すことを確認する", async () => {
      const response = await requestListSpots(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.deepEqual(
        response.body.spots.map((item: { spot_id: string }) => item.spot_id),
        expectedOutput3.listSpotIds,
      );
    });

    const inputData4 = { userId: "usr_solo_b", seed: soloSeed };
    const expectedOutput4 = { status: 200, listSpotIds: ["spot_solo_b"] };
    it("ケース4：未連携ユーザーBが取得したとき、未連携ユーザーAや別ペアのスポットが混ざらず本人のみ返すことを確認する", async () => {
      const response = await requestListSpots(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.deepEqual(
        response.body.spots.map((item: { spot_id: string }) => item.spot_id),
        expectedOutput4.listSpotIds,
      );
    });

    const inputData5 = { userId: "usr_empty", seed: createSpotSeed({ mapSpotsByScopeId: {} }) };
    const expectedOutput5 = { status: 200, count: 0 };
    it("ケース5：スポットが0件のとき、空配列を返すことを確認する", async () => {
      const response = await requestListSpots(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      assert.equal(response.body.spots.length, expectedOutput5.count);
    });

    const inputData6 = { userId: "usr_partner" }; // 連携中のパートナー
    const expectedOutput6 = { status: 200, listSpotIds: ["spot_new", "spot_old"] };
    it("ケース6：連携中のパートナーが取得したとき、本人と同じペアのスポットが新しい順に返ることを確認する", async () => {
      const response = await requestListSpots(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      assert.deepEqual(
        response.body.spots.map((item: { spot_id: string }) => item.spot_id),
        expectedOutput6.listSpotIds,
      );
    });

    const inputData7 = { userId: "usr_me", seed: createSpotSeed({ mapSpotsByScopeId: {} }) }; // 登録済みでペアのスポットが0件
    const expectedOutput7 = { status: 200, count: 0 };
    it("ケース7：登録済みのユーザーのペア範囲にスポットが0件のとき、空配列を返すことを確認する", async () => {
      const response = await requestListSpots(inputData7);
      assert.equal(response.status, expectedOutput7.status);
      assert.equal(response.body.spots.length, expectedOutput7.count);
    });
  });
});
