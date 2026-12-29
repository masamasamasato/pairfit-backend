import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createSpotSeed, requestDeleteSpot } from "./helpers/spot";

describe("スポット削除", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, spotId: "spot_new" };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestDeleteSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("削除と別ペア保護", () => {
    const inputData1 = { spotId: "spot_new" };
    const expectedOutput1 = { status: 204, body: undefined, listRemainingSpotIds: ["spot_old"], listOtherSpotIds: ["spot_other"] };
    it("ケース1：自分のペアのスポットを削除したとき、204 を返し対象だけが一覧から消えることを確認する", async () => {
      const response = await requestDeleteSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body, expectedOutput1.body);
      const listSpots = await response.repository.listSpotsByScope({ scopeId: "pair_01" });
      assert.equal(listSpots.some((spot) => spot.spotId === "spot_new"), false);
      assert.deepEqual(listSpots.map((spot) => spot.spotId), expectedOutput1.listRemainingSpotIds);
      const listOtherSpots = await response.repository.listSpotsByScope({ scopeId: "pair_02" });
      assert.deepEqual(listOtherSpots.map((spot) => spot.spotId), expectedOutput1.listOtherSpotIds);
    });

    const inputData2 = { spotId: "spot_missing" };
    const expectedOutput2 = { status: 404, code: "SPOT_NOT_FOUND" };
    it("ケース2：存在しないスポットIDを指定したとき、404 SPOT_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestDeleteSpot(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { spotId: "spot_other" }; // 別ペアのスポット
    const expectedOutput3 = { status: 404, code: "SPOT_NOT_FOUND" };
    it("ケース3：別ペアのスポットIDを指定したとき、削除できず 404 SPOT_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestDeleteSpot(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
      const listOtherSpots = await response.repository.listSpotsByScope({ scopeId: "pair_02" });
      assert.equal(listOtherSpots.some((spot) => spot.spotId === "spot_other"), true);
    });

    const inputData4 = { spotId: "  " }; // 仕様確認中：OpenAPIのdeleteSpotに400応答が未記載
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース4：スポットIDが空白のみのとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestDeleteSpot(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });

    const inputData5 = { userId: "usr_me", spotId: "spot_old" }; // パートナーが作成したペア内スポット
    const expectedOutput5 = { status: 204, body: undefined, listRemainingSpotIds: ["spot_new"] };
    it("ケース5：パートナーが作成したペア内スポットを削除したとき、204 を返し一覧から消えることを確認する", async () => {
      const response = await requestDeleteSpot(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      assert.equal(response.body, expectedOutput5.body);
      const listSpots = await response.repository.listSpotsByScope({ scopeId: "pair_01" });
      assert.equal(listSpots.some((spot) => spot.spotId === "spot_old"), false);
      assert.deepEqual(listSpots.map((spot) => spot.spotId), expectedOutput5.listRemainingSpotIds);
    });

    const inputData6 = {
      userId: "usr_solo_1",
      spotId: "spot_solo_2",
      seed: createSpotSeed({
        listUsers: [
          { userId: "usr_solo_1", name: "ソロ1", gender: "male", colorCode: "#3A668C", heightCm: 170, targetWeightKg: 60, pairId: null },
          { userId: "usr_solo_2", name: "ソロ2", gender: "female", colorCode: "#C25934", heightCm: 160, targetWeightKg: 50, pairId: null },
        ],
        mapSpotsByScopeId: {
          usr_solo_1: [{
            spotId: "spot_solo_1",
            pairId: "usr_solo_1",
            createdByUserId: "usr_solo_1",
            name: "ソロ1のスポット",
            lat: 35.68,
            lng: 139.76,
            memo: null,
            walkId: null,
            createdAt: "2026-12-28T07:00:00+09:00",
            listPhotoS3Keys: [],
          }],
          usr_solo_2: [{
            spotId: "spot_solo_2",
            pairId: "usr_solo_2",
            createdByUserId: "usr_solo_2",
            name: "別ソロのスポット",
            lat: 35.68,
            lng: 139.76,
            memo: null,
            walkId: null,
            createdAt: "2026-12-28T07:00:00+09:00",
            listPhotoS3Keys: [],
          }],
        },
      }),
    };
    const expectedOutput6 = { status: 404, code: "SPOT_NOT_FOUND" };
    it("ケース6：未連携ユーザーが別の未連携ユーザーのスポットを削除しようとしたとき、404 SPOT_NOT_FOUND を返し相手のスポットが残ることを確認する", async () => {
      const response = await requestDeleteSpot(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      assert.equal(response.body.code, expectedOutput6.code);
      const listOtherSpots = await response.repository.listSpotsByScope({ scopeId: "usr_solo_2" });
      assert.equal(listOtherSpots.some((spot) => spot.spotId === "spot_solo_2"), true);
    });

    const inputData7 = {
      userId: "usr_solo_1",
      spotId: "spot_solo_1",
      seed: createSpotSeed({
        listUsers: [
          { userId: "usr_solo_1", name: "ソロ1", gender: "male", colorCode: "#3A668C", heightCm: 170, targetWeightKg: 60, pairId: null },
          { userId: "usr_solo_2", name: "ソロ2", gender: "female", colorCode: "#C25934", heightCm: 160, targetWeightKg: 50, pairId: null },
        ],
        mapSpotsByScopeId: {
          usr_solo_1: [{
            spotId: "spot_solo_1",
            pairId: "usr_solo_1",
            createdByUserId: "usr_solo_1",
            name: "ソロ1のスポット",
            lat: 35.68,
            lng: 139.76,
            memo: null,
            walkId: null,
            createdAt: "2026-12-28T07:00:00+09:00",
            listPhotoS3Keys: [],
          }],
        },
      }),
    };
    const expectedOutput7 = { status: 204 };
    it("ケース7：未連携ユーザーが本人のスポットを削除したとき、204 を返し一覧から消えることを確認する", async () => {
      const response = await requestDeleteSpot(inputData7);
      assert.equal(response.status, expectedOutput7.status);
      const listSpots = await response.repository.listSpotsByScope({ scopeId: "usr_solo_1" });
      assert.equal(listSpots.some((spot) => spot.spotId === "spot_solo_1"), false);
    });

    const inputData8 = {}; // スポットID省略。仕様確認中：OpenAPIのdeleteSpotに400応答が未記載
    const expectedOutput8 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース8：スポットIDが指定されていないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestDeleteSpot(inputData8);
      assert.equal(response.status, expectedOutput8.status);
      assert.equal(response.body.code, expectedOutput8.code);
    });
  });
});
