import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestDeleteWeight } from "./helpers/weight";

describe("体重記録削除", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, recordedDate: "2026-12-30" };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestDeleteWeight(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("指定日の削除とエラー", () => {
    const inputData1 = { recordedDate: "2026-12-30" };
    const expectedOutput1 = { status: 204, body: undefined };
    it("ケース1：存在する日付を削除したとき、204 を返し記録が削除されることを確認する", async () => {
      const response = await requestDeleteWeight(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body, expectedOutput1.body);
      const listLogs = await response.repository.listWeightLogs({ userId: "usr_me" });
      assert.equal(listLogs.some((item) => item.recordedDate === "2026-12-30"), false);
    });

    const inputData2 = { recordedDate: "2026-12-01" }; // 未記録の日付
    const expectedOutput2 = { status: 404, code: "WEIGHT_LOG_NOT_FOUND" };
    it("ケース2：記録がない日付を指定したとき、404 WEIGHT_LOG_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestDeleteWeight(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { userId: "usr_other", recordedDate: "2026-12-30" }; // 他ユーザーの記録
    const expectedOutput3 = { status: 404, code: "WEIGHT_LOG_NOT_FOUND" };
    it("ケース3：他ユーザーの記録日付を指定したとき、削除できず 404 WEIGHT_LOG_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestDeleteWeight(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
      const listMeLogs = await response.repository.listWeightLogs({ userId: "usr_me" });
      assert.equal(listMeLogs.some((item) => item.recordedDate === "2026-12-30"), true);
    });

    const inputData4 = { recordedDate: "2026-02-30" }; // 存在しない暦日
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース4：存在しない暦日を指定したとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestDeleteWeight(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });
  });
});
