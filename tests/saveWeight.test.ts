import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestSaveWeight } from "./helpers/weight";

describe("体重記録保存", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, body: { recorded_date: "2026-12-30", weight_kg: 65.0 } };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestSaveWeight(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("保存と上書き", () => {
    const inputData1 = { body: { recorded_date: "2026-12-29", weight_kg: 65.2 } }; // 新規日付
    const expectedOutput1 = { status: 201, recorded_date: "2026-12-29", weight_kg: 65.2 };
    it("ケース1：新規の日付で体重を保存したとき、201 で保存した記録を返すことを確認する", async () => {
      const response = await requestSaveWeight(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.recorded_date, expectedOutput1.recorded_date);
      assert.equal(response.body.weight_kg, expectedOutput1.weight_kg);
      const listLogs = await response.repository.listWeightLogs({ userId: "usr_me" });
      assert.equal(listLogs.length, 7);
    });

    const inputData2 = { body: { recorded_date: "2026-12-30", weight_kg: 65.1 } }; // 既存日付の上書き
    const expectedOutput2 = { status: 201, weight_kg: 65.1 };
    it("ケース2：すでに記録がある日付を保存したとき、件数を増やさず上書きすることを確認する", async () => {
      const response = await requestSaveWeight(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.weight_kg, expectedOutput2.weight_kg);
      const listLogs = await response.repository.listWeightLogs({ userId: "usr_me" });
      assert.equal(listLogs.length, 6);
      assert.equal(listLogs.find((item) => item.recordedDate === "2026-12-30")?.weightKg, 65.1);
    });
  });

  describe("境界値と不正値", () => {
    const inputData1 = { body: { recorded_date: "2026-12-29", weight_kg: 20.0 } }; // 下限ちょうど
    const expectedOutput1 = { status: 201, weight_kg: 20.0 };
    it("ケース1：体重が下限の 20.0kg のとき、保存に成功することを確認する", async () => {
      const response = await requestSaveWeight(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.weight_kg, expectedOutput1.weight_kg);
    });

    const inputData2 = { body: { recorded_date: "2026-12-29", weight_kg: 19.9 } }; // 下限未満
    const expectedOutput2 = { status: 400, code: "INVALID_WEIGHT" };
    it("ケース2：体重が 19.9kg のとき、400 INVALID_WEIGHT を返すことを確認する", async () => {
      const response = await requestSaveWeight(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { body: { recorded_date: "2026-12-29", weight_kg: 300.0 } }; // 上限ちょうど
    const expectedOutput3 = { status: 201, weight_kg: 300.0 };
    it("ケース3：体重が上限の 300.0kg のとき、保存に成功することを確認する", async () => {
      const response = await requestSaveWeight(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.weight_kg, expectedOutput3.weight_kg);
    });

    const inputData4 = { body: { recorded_date: "2026-12-29", weight_kg: 300.1 } }; // 上限超過
    const expectedOutput4 = { status: 400, code: "INVALID_WEIGHT" };
    it("ケース4：体重が 300.1kg のとき、400 INVALID_WEIGHT を返すことを確認する", async () => {
      const response = await requestSaveWeight(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });

    const inputData5 = { body: { recorded_date: "2026-12-29", weight_kg: 65.15 } }; // 0.1kg 単位でない
    const expectedOutput5 = { status: 400, code: "INVALID_WEIGHT" };
    it("ケース5：体重が 0.1kg 単位でないとき、400 INVALID_WEIGHT を返すことを確認する", async () => {
      const response = await requestSaveWeight(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      assert.equal(response.body.code, expectedOutput5.code);
    });

    const inputData6 = { body: { recorded_date: "2026-02-30", weight_kg: 65.0 } }; // 存在しない暦日
    const expectedOutput6 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース6：存在しない日付（2026-02-30）を指定したとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestSaveWeight(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      assert.equal(response.body.code, expectedOutput6.code);
    });
  });
});
