import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createPairSeed, requestJoinPair } from "./helpers/pair";

describe("招待コードによるペア連携", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, body: { invite_code: "PF-7K2M9Q" } };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestJoinPair(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("招待コードの検証と連携", () => {
    const inputData1 = { userId: "usr_solo", body: { invite_code: "INVALID" } };
    const expectedOutput1 = { status: 400, code: "INVALID_INVITE_CODE" };
    it("ケース1：招待コードの形式が不正なとき、400 INVALID_INVITE_CODE を返すことを確認する", async () => {
      const response = await requestJoinPair(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { userId: "usr_me", body: { invite_code: "PF-7K2M9Q" } };
    const expectedOutput2 = { status: 400, code: "ALREADY_PAIRED" };
    it("ケース2：すでにペア連携済みのユーザーが参加しようとしたとき、400 ALREADY_PAIRED を返すことを確認する", async () => {
      const response = await requestJoinPair(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { userId: "usr_solo", body: { invite_code: "PF-999999" } };
    const expectedOutput3 = { status: 404, code: "INVITE_CODE_NOT_FOUND" };
    it("ケース3：存在しない招待コードを指定したとき、404 INVITE_CODE_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestJoinPair(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
    });

    const inputData4 = {
      userId: "usr_solo",
      body: { invite_code: "PF-SELF01" },
      seed: createPairSeed({
        listPairs: [{
          pairId: "pair_self",
          userAId: "usr_solo",
          userBId: null,
          inviteCode: "PF-SELF01",
          expiresAt: "2027-01-04T09:00:00Z",
          createdAt: "2026-12-28T09:00:00Z",
        }],
      }),
    };
    const expectedOutput4 = { status: 400, code: "INVALID_INVITE_CODE" };
    it("ケース4：自分が発行した招待コードを指定したとき、400 INVALID_INVITE_CODE を返すことを確認する", async () => {
      const response = await requestJoinPair(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });

    const inputData5 = {
      userId: "usr_solo",
      body: { invite_code: "PF-EXP001" },
      seed: createPairSeed({
        listPairs: [{
          pairId: "pair_exp",
          userAId: "usr_me",
          userBId: null,
          inviteCode: "PF-EXP001",
          expiresAt: "2026-12-28T09:00:00Z", // 期限切れちょうど
          createdAt: "2026-12-21T09:00:00Z",
        }],
      }),
    };
    const expectedOutput5 = { status: 400, code: "INVALID_INVITE_CODE" };
    it("ケース5：有効期限切れの招待コードを指定したとき、400 INVALID_INVITE_CODE を返すことを確認する", async () => {
      const response = await requestJoinPair(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      assert.equal(response.body.code, expectedOutput5.code);
    });

    const inputData6 = {
      userId: "usr_solo",
      body: { invite_code: "PF-OK1234" },
      seed: createPairSeed({
        listPairs: [{
          pairId: "pair_ok",
          userAId: "usr_partner",
          userBId: null,
          inviteCode: "PF-OK1234",
          expiresAt: "2026-12-28T09:00:01Z", // 有効期限の1秒前
          createdAt: "2026-12-21T09:00:00Z",
        }],
      }),
    };
    const expectedOutput6 = { status: 200, pair_status: "paired", pair_id: "pair_ok", partnerUserId: "usr_partner" };
    it("ケース6：有効な招待コードで参加したとき、連携が完了しパートナーの生体重を含まない情報を返すことを確認する", async () => {
      const response = await requestJoinPair(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      assert.equal(response.body.pair_status, expectedOutput6.pair_status);
      assert.equal(response.body.pair_id, expectedOutput6.pair_id);
      assert.equal(response.body.partner.user_id, expectedOutput6.partnerUserId);
      assert.equal("bmi" in response.body.partner, false);
      assert.equal("current_weight_kg" in response.body.partner, false);
    });
  });

  describe("プロフィールの登録状態", () => {
    const inputData1 = {
      userId: "usr_solo",
      body: { invite_code: "PF-OK1234" },
      seed: createPairSeed({
        listUsers: createPairSeed().listUsers!.filter((user) => user.userId !== "usr_solo"),
        listPairs: [{
          pairId: "pair_ok",
          userAId: "usr_partner",
          userBId: null,
          inviteCode: "PF-OK1234",
          expiresAt: "2027-01-04T09:00:00Z",
          createdAt: "2026-12-28T09:00:00Z",
        }],
      }),
    };
    const expectedOutput1 = { status: 404, code: "PROFILE_NOT_FOUND", userBId: null };
    it("ケース1：プロフィールがないユーザーが参加しようとしたとき、404 PROFILE_NOT_FOUND を返し招待が未使用のまま残ることを確認する", async () => {
      const response = await requestJoinPair(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
      const invitePair = await response.repository.findPairByInviteCode({ inviteCode: "PF-OK1234" });
      assert.equal(invitePair?.userBId, expectedOutput1.userBId);
    });

    const inputData2 = {
      userId: "usr_solo",
      body: { invite_code: "PF-OK1234" },
      seed: createPairSeed({
        listUsers: createPairSeed().listUsers!.map((user) => user.userId === "usr_solo" ? { ...user, heightCm: null } : user),
        listPairs: [{
          pairId: "pair_ok",
          userAId: "usr_partner",
          userBId: null,
          inviteCode: "PF-OK1234",
          expiresAt: "2027-01-04T09:00:00Z",
          createdAt: "2026-12-28T09:00:00Z",
        }],
      }),
    };
    const expectedOutput2 = { status: 404, code: "PROFILE_NOT_FOUND", userBId: null };
    it("ケース2：必須項目が未登録のユーザーが参加しようとしたとき、404 PROFILE_NOT_FOUND を返し招待が未使用のまま残ることを確認する", async () => {
      const response = await requestJoinPair(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
      const invitePair = await response.repository.findPairByInviteCode({ inviteCode: "PF-OK1234" });
      assert.equal(invitePair?.userBId, expectedOutput2.userBId);
    });
  });
});
