import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestDeleteSpot } from "./helpers/spot";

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
    const expectedOutput1 = { status: 204, body: undefined };
    it("ケース1：自分のペアのスポットを削除したとき、204 を返し一覧から消えることを確認する", async () => {
      const response = await requestDeleteSpot(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body, expectedOutput1.body);
      const listSpots = await response.repository.listSpotsByScope({ scopeId: "pair_01" });
      assert.equal(listSpots.some((spot) => spot.spotId === "spot_new"), false);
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
  });
});
