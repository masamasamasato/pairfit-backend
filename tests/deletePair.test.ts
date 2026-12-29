import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestDeletePair } from "./helpers/pair";

describe("ペア解除", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestDeletePair(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("ペアの解除", () => {
    const inputData1 = { userId: "usr_solo" };
    const expectedOutput1 = { status: 404, code: "PAIR_NOT_FOUND" };
    it("ケース1：未連携のユーザーが解除しようとしたとき、404 PAIR_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestDeletePair(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { userId: "usr_me" };
    const expectedOutput2 = { status: 200, pair_status: "none" };
    it("ケース2：連携済みのユーザーが解除したとき、双方のペアIDが外れ pair_status が none になることを確認する", async () => {
      const response = await requestDeletePair(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.pair_status, expectedOutput2.pair_status);
      const meAfter = await response.repository.findUser({ userId: "usr_me" });
      const partnerAfter = await response.repository.findUser({ userId: "usr_partner" });
      assert.equal(meAfter?.pairId, null);
      assert.equal(partnerAfter?.pairId, null);
    });
  });
});
