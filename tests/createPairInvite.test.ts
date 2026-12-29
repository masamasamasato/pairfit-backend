import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createPairSeed, requestCreateInviteAndJoin, requestCreatePairInvite } from "./helpers/pair";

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

  describe("招待コードの重複", () => {
    const inputData1 = {
      userId: "usr_solo",
      listInviteCodes: ["PF-7K2M9Q", "PF-ABCDEF"],
      seed: createPairSeed({
        listPairs: [{
          pairId: "pair_other",
          userAId: "usr_me",
          userBId: null,
          inviteCode: "PF-7K2M9Q",
          expiresAt: "2026-12-28T09:00:01Z",
          createdAt: "2026-12-21T09:00:00Z",
        }],
      }),
    };
    const expectedOutput1 = { status: 201, invite_code: "PF-ABCDEF", existingPairId: "pair_other" };
    it("ケース1：生成したコードが有効な招待と重複したとき、別のコードを作り直して発行することを確認する", async () => {
      const response = await requestCreatePairInvite(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.invite_code, expectedOutput1.invite_code);
      const savedPair = await response.repository.findPairByUser({ userId: "usr_solo" });
      assert.equal(savedPair?.inviteCode, expectedOutput1.invite_code);
      const existingPair = await response.repository.findPairByInviteCode({ inviteCode: "PF-7K2M9Q" });
      assert.equal(existingPair?.pairId, expectedOutput1.existingPairId);
    });

    const inputData2 = {
      userId: "usr_solo",
      listInviteCodes: ["PF-7K2M9Q"],
      joinUserId: "usr_partner",
      seed: createPairSeed({
        listPairs: [{
          pairId: "pair_other",
          userAId: "usr_me",
          userBId: null,
          inviteCode: "PF-7K2M9Q",
          expiresAt: "2026-12-28T09:00:00Z",
          createdAt: "2026-12-21T09:00:00Z",
        }],
      }),
    };
    const expectedOutput2 = { status: 201, invite_code: "PF-7K2M9Q", joinStatus: 200, pair_id: "pair_new01" };
    it("ケース2：重複したコードが期限切れの招待のコードであるとき、そのコードで発行し他のユーザーが参加できることを確認する", async () => {
      const response = await requestCreateInviteAndJoin(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.invite_code, expectedOutput2.invite_code);
      assert.equal(response.joinStatus, expectedOutput2.joinStatus);
      assert.equal(response.joinBody.pair_id, expectedOutput2.pair_id);
    });

    const inputData3 = {
      userId: "usr_solo",
      listInviteCodes: ["PF-7K2M9Q", "PF-7K2M9Q", "PF-7K2M9Q", "PF-7K2M9Q", "PF-ABCDEF"],
      seed: createPairSeed({
        listPairs: [{
          pairId: "pair_other",
          userAId: "usr_me",
          userBId: null,
          inviteCode: "PF-7K2M9Q",
          expiresAt: "2026-12-28T09:00:01Z",
          createdAt: "2026-12-21T09:00:00Z",
        }],
      }),
    };
    const expectedOutput3 = { status: 201, invite_code: "PF-ABCDEF" };
    it("ケース3：5回目の生成で重複しないコードができたとき、そのコードを発行することを確認する", async () => {
      const response = await requestCreatePairInvite(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.invite_code, expectedOutput3.invite_code);
    });

    const inputData4 = {
      userId: "usr_solo",
      listInviteCodes: ["PF-7K2M9Q", "PF-7K2M9Q", "PF-7K2M9Q", "PF-7K2M9Q", "PF-7K2M9Q", "PF-ABCDEF"],
      seed: createPairSeed({
        listPairs: [{
          pairId: "pair_other",
          userAId: "usr_me",
          userBId: null,
          inviteCode: "PF-7K2M9Q",
          expiresAt: "2026-12-28T09:00:01Z",
          createdAt: "2026-12-21T09:00:00Z",
        }],
      }),
    };
    const expectedOutput4 = { status: 409, code: "CONFLICT", pair: null };
    it("ケース4：5回生成しても有効な招待と重複したとき、409 CONFLICT を返し招待を保存しないことを確認する", async () => {
      const response = await requestCreatePairInvite(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
      assert.equal(await response.repository.findPairByUser({ userId: "usr_solo" }), expectedOutput4.pair);
    });
  });
});
