import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createPairSeed, requestGetPair } from "./helpers/pair";

describe("ペア情報取得", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestGetPair(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("ペア状態の取得とプライバシー保護", () => {
    const inputData1 = { userId: "usr_solo" };
    const expectedOutput1 = { status: 200, pair_status: "none", pair_id: null, partner: null };
    it("ケース1：未連携のとき、pair_status が none で partner が null であることを確認する", async () => {
      const response = await requestGetPair(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.pair_status, expectedOutput1.pair_status);
      assert.equal(response.body.pair_id, expectedOutput1.pair_id);
      assert.equal(response.body.partner, expectedOutput1.partner);
    });

    const inputData2 = {
      userId: "usr_solo",
      seed: createPairSeed({
        listPairs: [{
          pairId: "pair_inv",
          userAId: "usr_solo",
          userBId: null,
          inviteCode: "PF-123456",
          expiresAt: "2027-01-04T09:00:00Z",
          createdAt: "2026-12-28T09:00:00Z",
        }],
      }),
    };
    const expectedOutput2 = { status: 200, pair_status: "invited", pair_id: "pair_inv", partner: null };
    it("ケース2：招待コード発行済みで相手待ちのとき、pair_status が invited であることを確認する", async () => {
      const response = await requestGetPair(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.pair_status, expectedOutput2.pair_status);
      assert.equal(response.body.pair_id, expectedOutput2.pair_id);
      assert.equal(response.body.partner, expectedOutput2.partner);
    });

    const inputData3 = { userId: "usr_me" };
    const expectedOutput3 = { status: 200, pair_status: "paired", partnerUserId: "usr_partner", partnerName: "はるか" };
    it("ケース3：連携済みのとき、パートナーの体型ステージを返し生体重・BMI・身長を含めないことを確認する", async () => {
      const response = await requestGetPair(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.pair_status, expectedOutput3.pair_status);
      assert.equal(response.body.partner.user_id, expectedOutput3.partnerUserId);
      assert.equal(response.body.partner.name, expectedOutput3.partnerName);
      assert.equal(typeof response.body.partner.body_stage, "number");
      assert.equal("weight_kg" in response.body.partner, false);
      assert.equal("current_weight_kg" in response.body.partner, false);
      assert.equal("target_weight_kg" in response.body.partner, false);
      assert.equal("bmi" in response.body.partner, false);
      assert.equal("height_cm" in response.body.partner, false);
    });
  });
});
