import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createMeSeed, requestResetMyData } from "./helpers/me";

describe("記録リセット", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestResetMyData(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("記録の削除とプロフィール・ペアの保持", () => {
    const inputData1 = { userId: "usr_me" };
    const expectedOutput1 = {
      status: 200,
      reset: true,
      deleted_weight_logs: 2,
      deleted_walk_sessions: 2,
      travel_challenges_reset: true,
    };
    it("ケース1：記録が存在するユーザーがリセットしたとき、体重・散歩の削除件数を返しプロフィールとペアが残ることを確認する", async () => {
      const response = await requestResetMyData(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.reset, expectedOutput1.reset);
      assert.equal(response.body.deleted_weight_logs, expectedOutput1.deleted_weight_logs);
      assert.equal(response.body.deleted_walk_sessions, expectedOutput1.deleted_walk_sessions);
      assert.equal(response.body.travel_challenges_reset, expectedOutput1.travel_challenges_reset);
      assert.equal(typeof response.body.reset_at, "string");
      const userAfter = await response.repository.findUser({ userId: "usr_me" });
      assert.equal(userAfter?.name, "まさと");
      assert.equal(userAfter?.pairId, "pair_01");
      const listLogsAfter = await response.repository.listWeightLogs({ userId: "usr_me" });
      assert.equal(listLogsAfter.length, 0);
    });

    const inputData2 = {
      userId: "usr_empty",
      seed: createMeSeed({ listUsers: [], listPairs: [], mapWeightLogsByUserId: {}, mapWalkSessionsByUserId: {}, hasTravelChallenges: false }),
    };
    const expectedOutput2 = {
      status: 200,
      reset: true,
      deleted_weight_logs: 0,
      deleted_walk_sessions: 0,
      travel_challenges_reset: false,
    };
    it("ケース2：記録が0件のユーザーがリセットしたとき、削除件数0で成功することを確認する", async () => {
      const response = await requestResetMyData(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.deleted_weight_logs, expectedOutput2.deleted_weight_logs);
      assert.equal(response.body.deleted_walk_sessions, expectedOutput2.deleted_walk_sessions);
      assert.equal(response.body.travel_challenges_reset, expectedOutput2.travel_challenges_reset);
    });
  });
});
