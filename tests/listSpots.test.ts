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
  });

  describe("ペア範囲の取得と並び順", () => {
    const inputData1 = { userId: "usr_me" };
    const expectedOutput1 = { status: 200, listSpotIds: ["spot_new", "spot_old"] };
    it("ケース1：ペア連携済みのユーザーが取得したとき、自分のペアのスポットだけを新しい順にメディアURL付きで返すことを確認する", async () => {
      const response = await requestListSpots(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.deepEqual(
        response.body.spots.map((item: { spot_id: string }) => item.spot_id),
        expectedOutput1.listSpotIds,
      );
      assert.equal(response.body.spots[0].media[0].media_type, "photo");
      assert.equal(response.body.spots[0].media[0].url, "https://cdn.example.com/spots/pair_01/spot_new/photo_01.jpg");
      assert.equal(response.body.spots[0].media[1].media_type, "video");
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

    const inputData3 = { userId: "usr_solo", seed: createSpotSeed({ mapSpotsByScopeId: {} }) };
    const expectedOutput3 = { status: 200, count: 0 };
    it("ケース3：スポットが0件のとき、空配列を返すことを確認する", async () => {
      const response = await requestListSpots(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.spots.length, expectedOutput3.count);
    });
  });
});
