import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createPairSeed, requestCreatePairInvite } from "./helpers/pair";

describe("招待コード発行", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestCreatePairInvite(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("招待コードの発行と再利用", () => {
    const inputData1 = { userId: "usr_me" };
    const expectedOutput1 = { status: 400, code: "ALREADY_PAIRED" };
    it("ケース1：すでにペア連携済みのとき、400 ALREADY_PAIRED を返すことを確認する", async () => {
      const response = await requestCreatePairInvite(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { userId: "usr_solo" };
    const expectedOutput2 = { status: 201, invite_code: "PF-7K2M9Q", pair_id: "pair_new01", expires_at: "2027-01-04T09:00:00.000Z" };
    it("ケース2：未連携のユーザーが発行したとき、7日間有効な招待コードを 201 で返すことを確認する", async () => {
      const response = await requestCreatePairInvite(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.invite_code, expectedOutput2.invite_code);
      assert.equal(response.body.pair_id, expectedOutput2.pair_id);
      assert.equal(response.body.expires_at, expectedOutput2.expires_at);
    });

    const inputData3 = {
      userId: "usr_solo",
      seed: createPairSeed({
        listPairs: [{
          pairId: "pair_existing",
          userAId: "usr_solo",
          userBId: null,
          inviteCode: "PF-OLD123",
          expiresAt: "2026-12-28T09:00:01Z", // 有効期限の1秒前
          createdAt: "2026-12-21T09:00:00Z",
        }],
      }),
    };
    const expectedOutput3 = { status: 201, invite_code: "PF-OLD123", pair_id: "pair_existing" };
    it("ケース3：有効期限内の未使用コードがあるとき、既存のコードをそのまま返すことを確認する", async () => {
      const response = await requestCreatePairInvite(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.invite_code, expectedOutput3.invite_code);
      assert.equal(response.body.pair_id, expectedOutput3.pair_id);
    });

    const inputData4 = {
      userId: "usr_solo",
      seed: createPairSeed({
        listPairs: [{
          pairId: "pair_expired",
          userAId: "usr_solo",
          userBId: null,
          inviteCode: "PF-EXP123",
          expiresAt: "2026-12-28T09:00:00Z", // 現在時刻ちょうどで期限切れ
          createdAt: "2026-12-21T09:00:00Z",
        }],
      }),
    };
    const expectedOutput4 = { status: 201, invite_code: "PF-7K2M9Q", pair_id: "pair_new01" };
    it("ケース4：既存コードが期限切れのとき、新しい招待コードを再発行することを確認する", async () => {
      const response = await requestCreatePairInvite(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.invite_code, expectedOutput4.invite_code);
      assert.equal(response.body.pair_id, expectedOutput4.pair_id);
    });
  });
});
