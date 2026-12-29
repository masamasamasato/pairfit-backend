import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createWeightSeed, requestDeleteWeight } from "./helpers/weight";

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
    const expectedOutput1 = {
      status: 204,
      body: undefined,
      listRemainingDates: ["2026-11-15", "2026-11-30", "2026-12-01", "2026-12-27", "2026-12-28"], // 本人の残り5日分
      listOtherDates: ["2026-12-30"], // 他ユーザーの同日記録
    };
    it("ケース1：存在する日付を削除したとき、204 を返し記録が削除されることを確認する", async () => {
      const response = await requestDeleteWeight(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body, expectedOutput1.body);
      const listLogs = await response.repository.listWeightLogs({ userId: "usr_me" });
      assert.equal(listLogs.some((item) => item.recordedDate === "2026-12-30"), false);
      assert.deepEqual(
        listLogs.map((item) => item.recordedDate).sort(),
        expectedOutput1.listRemainingDates,
      );
      const listOtherLogs = await response.repository.listWeightLogs({ userId: "usr_other" });
      assert.deepEqual(listOtherLogs.map((item) => item.recordedDate), expectedOutput1.listOtherDates);
    });

    const inputData2 = { recordedDate: "2026-12-02" }; // 未記録の日付
    const expectedOutput2 = { status: 404, code: "WEIGHT_LOG_NOT_FOUND" };
    it("ケース2：記録がない日付を指定したとき、404 WEIGHT_LOG_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestDeleteWeight(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { userId: "usr_other", recordedDate: "2026-12-28" }; // 本人だけに存在する日付を他ユーザーで削除
    const expectedOutput3 = { status: 404, code: "WEIGHT_LOG_NOT_FOUND" };
    it("ケース3：他ユーザーの記録日付を指定したとき、削除できず 404 WEIGHT_LOG_NOT_FOUND を返すことを確認する", async () => {
      const response = await requestDeleteWeight(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
      const listMeLogs = await response.repository.listWeightLogs({ userId: "usr_me" });
      assert.equal(listMeLogs.some((item) => item.recordedDate === "2026-12-28"), true);
    });

    const inputData4 = { recordedDate: "2026-02-30" }; // 存在しない暦日（仕様確認中：OpenAPIのdeleteWeightに400応答が未記載）
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース4：存在しない暦日を指定したとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestDeleteWeight(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });

    const inputData5 = { recordedDate: "2026-12-30x" }; // 形式不正（仕様確認中：OpenAPIのdeleteWeightに400応答が未記載）
    const expectedOutput5 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース5：日付の形式が不正なとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestDeleteWeight(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      assert.equal(response.body.code, expectedOutput5.code);
    });

    const inputData6 = {}; // 日付の省略（仕様確認中：OpenAPIのdeleteWeightに400応答が未記載）
    const expectedOutput6 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース6：日付が省略されたとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestDeleteWeight(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      assert.equal(response.body.code, expectedOutput6.code);
    });

    const inputData7 = {
      recordedDate: "2024-02-29", // うるう年の2月29日（有効な日付で、記録あり）
      seed: createWeightSeed({
        mapWeightLogsByUserId: { usr_me: [{ recordedDate: "2024-02-29", weightKg: 66.0 }] },
      }),
    };
    const expectedOutput7 = { status: 204 };
    it("ケース7：うるう年の 2024-02-29 を指定したとき、有効な日付として扱い 204 を返すことを確認する", async () => {
      const response = await requestDeleteWeight(inputData7);
      assert.equal(response.status, expectedOutput7.status);
    });

    const inputData8 = { recordedDate: "2026-02-29" }; // うるう年でない年の2月29日（仕様確認中：OpenAPIのdeleteWeightに400応答が未記載）
    const expectedOutput8 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース8：うるう年でない 2026-02-29 を指定したとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestDeleteWeight(inputData8);
      assert.equal(response.status, expectedOutput8.status);
      assert.equal(response.body.code, expectedOutput8.code);
    });
  });
});
