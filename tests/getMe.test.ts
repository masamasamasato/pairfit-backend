import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createMeSeed, requestGetMe } from "./helpers/me";

describe("プロフィール取得", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestGetMe(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { userId: "" };
    const expectedOutput2 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース2：ユーザーIDが空文字のとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestGetMe(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });
  });

  describe("未登録・登録済みプロフィールの取得", () => {
    const inputData1 = { userId: "usr_unknown" };
    const expectedOutput1 = { status: 404, code: "PROFILE_NOT_FOUND" };
    it("ケース1：プロフィールが未登録のとき、404 PROFILE_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestGetMe(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { userId: "usr_me" };
    const expectedOutput2 = {
      status: 200,
      profile_registered: true,
      current_weight_kg: 65.0,
      bmi: 22.5, // 65 / (1.7^2) = 22.49 -> 22.5
      body_stage: 4,
      pair_status: "paired",
      pair_id: "pair_01",
    };
    it("ケース2：登録済みかつペア連携済みのとき、体重・BMI・体型ステージ・ペア状態を返すことを確認する", async () => {
      const response = await requestGetMe(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.profile_registered, expectedOutput2.profile_registered);
      assert.equal(response.body.current_weight_kg, expectedOutput2.current_weight_kg);
      assert.equal(response.body.bmi, expectedOutput2.bmi);
      assert.equal(response.body.body_stage, expectedOutput2.body_stage);
      assert.equal(response.body.pair_status, expectedOutput2.pair_status);
      assert.equal(response.body.pair_id, expectedOutput2.pair_id);
    });

    const inputData3 = {
      userId: "usr_me",
      seed: createMeSeed({
        listUsers: [{ userId: "usr_me", heightCm: null, targetWeightKg: null, pairId: null }],
        listPairs: [],
        mapWeightLogsByUserId: {},
      }),
    };
    const expectedOutput3 = {
      status: 200,
      profile_registered: false,
      current_weight_kg: null,
      bmi: null,
      body_stage: 5,
      pair_status: "none",
      pair_id: null,
    };
    it("ケース3：名前・性別・身長・体重記録が未登録のとき、profile_registered が false で体重とBMIが null であることを確認する", async () => {
      const response = await requestGetMe(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.profile_registered, expectedOutput3.profile_registered);
      assert.equal(response.body.current_weight_kg, expectedOutput3.current_weight_kg);
      assert.equal(response.body.bmi, expectedOutput3.bmi);
      assert.equal(response.body.body_stage, expectedOutput3.body_stage);
      assert.equal(response.body.pair_status, expectedOutput3.pair_status);
      assert.equal(response.body.pair_id, expectedOutput3.pair_id);
    });

    const inputData4 = {
      userId: "usr_me",
      seed: createMeSeed({
        listPairs: [{
          pairId: "pair_inv",
          userAId: "usr_me",
          userBId: null,
          inviteCode: "PF-123456",
          expiresAt: "2027-01-04T09:00:00+09:00",
          createdAt: "2026-12-28T09:00:00+09:00",
        }],
      }),
    };
    const expectedOutput4 = { status: 200, pair_status: "invited" };
    it("ケース4：招待コード発行済みで相手待ちのとき、pair_status が invited であることを確認する", async () => {
      const response = await requestGetMe(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.pair_status, expectedOutput4.pair_status);
    });
  });
});
