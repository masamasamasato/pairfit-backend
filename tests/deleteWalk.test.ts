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
  });
});
