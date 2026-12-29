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
      listWalkIds: ["walk_new", "walk_old"],
      firstSpotCount: 1,
      firstThumbnailUrl: "https://cdn.example.com/spots/pair_01/spot_1/photo_01.jpg",
      secondThumbnailUrl: null,
    };
    it("ケース1：複数の散歩記録があるとき、新しい順に並びスポット数と写真のサムネイルURLを返すことを確認する", async () => {
      const response = await requestListWalks(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.deepEqual(
        response.body.walks.map((item: { walk_id: string }) => item.walk_id),
        expectedOutput1.listWalkIds,
      );
      assert.equal(response.body.walks[0].spot_count, expectedOutput1.firstSpotCount);
      assert.equal(response.body.walks[0].thumbnail_url, expectedOutput1.firstThumbnailUrl);
      assert.equal(response.body.walks[1].thumbnail_url, expectedOutput1.secondThumbnailUrl);
    });

    const inputData2 = { seed: createWalkSeed({ mapWalkSessionsByUserId: {} }) };
    const expectedOutput2 = { status: 200, count: 0 };
    it("ケース2：散歩記録が0件のとき、空配列を返すことを確認する", async () => {
      const response = await requestListWalks(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.walks.length, expectedOutput2.count);
    });
  });
});
