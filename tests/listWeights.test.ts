import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createWeightSeed, requestListWeights } from "./helpers/weight";

describe("体重記録一覧取得", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestListWeights(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("利用者間のデータ分離", () => {
    const inputData1 = { userId: "usr_partner" }; // パートナー本人として取得
    const expectedOutput1 = { status: 200, latestWeightKg: 52.0, targetWeightKg: 49.0, listDates: ["2026-12-29"] };
    it("ケース1：JWT の sub をパートナーに切り替えたとき、パートナーの記録と目標体重だけを返すことを確認する", async () => {
      const response = await requestListWeights(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.latest_weight_kg, expectedOutput1.latestWeightKg);
      assert.equal(response.body.target_weight_kg, expectedOutput1.targetWeightKg);
      assert.deepEqual(
        response.body.records.map((item: { recorded_date: string }) => item.recorded_date),
        expectedOutput1.listDates,
      );
    });

    const inputData2 = { userId: "usr_me", queryUserId: "usr_other" }; // クエリで他人IDを偽装
    const expectedOutput2 = { status: 200, latestWeightKg: 65.5, targetWeightKg: 60.0, listDates: ["2026-12-30", "2026-12-28"] };
    it("ケース2：クエリに他ユーザーの user_id を偽装しても、JWT の sub の記録と目標体重だけを返すことを確認する", async () => {
      const response = await requestListWeights(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.latest_weight_kg, expectedOutput2.latestWeightKg);
      assert.equal(response.body.target_weight_kg, expectedOutput2.targetWeightKg);
      assert.deepEqual(
        response.body.records.map((item: { recorded_date: string }) => item.recorded_date),
        expectedOutput2.listDates,
      );
    });
  });

  describe("期間指定と境界日・並び順", () => {
    const inputData1 = {}; // period 省略（2026-12-30 は水曜なので week は 12-28〜12-30、基準は 12-27 の 66.5kg）
    const expectedOutput1 = { status: 200, period: "week", latestWeightKg: 65.5, changeKg: -1.0, targetWeightKg: 60.0, listDates: ["2026-12-30", "2026-12-28"] };
    it("ケース1：期間を省略したとき、week として期間内の記録を新しい順に返すことを確認する", async () => {
      const response = await requestListWeights(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.period, expectedOutput1.period);
      assert.equal(response.body.latest_weight_kg, expectedOutput1.latestWeightKg);
      assert.equal(response.body.change_kg, expectedOutput1.changeKg);
      assert.equal(response.body.target_weight_kg, expectedOutput1.targetWeightKg);
      assert.deepEqual(
        response.body.records.map((item: { recorded_date: string }) => item.recorded_date),
        expectedOutput1.listDates,
      );
    });

    const inputData2 = {
      period: "month",
      seed: createWeightSeed({
        mapWeightLogsByUserId: {
          usr_me: [
            { recordedDate: "2026-11-30", weightKg: 67.2 }, // 前月末（除外）
            { recordedDate: "2026-12-01", weightKg: 67.0 }, // 月初ちょうど（含む）
            { recordedDate: "2026-12-30", weightKg: 65.5 }, // 終了日ちょうど（含む）
            { recordedDate: "2026-12-31", weightKg: 65.0 }, // 終了日の翌日（除外）
          ],
        },
      }),
    };
    const expectedOutput2 = { status: 200, period: "month", listDates: ["2026-12-30", "2026-12-01"] };
    it("ケース2：period に month を指定したとき、月初（12-01）と終了日（12-30）を含み前月末（11-30）と翌日（12-31）を含まないことを確認する", async () => {
      const response = await requestListWeights(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.period, expectedOutput2.period);
      assert.deepEqual(
        response.body.records.map((item: { recorded_date: string }) => item.recorded_date),
        expectedOutput2.listDates,
      );
    });

    const inputData3 = { period: "start" };
    // 仕様確認中：月初より前の基準記録を履歴に含めるかは仕様確定後に再確認する
    const expectedOutput3 = { status: 200, period: "start", changeKg: -2.5, count: 6 };
    it("ケース3：period に start を指定したとき、初回からの全記録と変化量を返すことを確認する", async () => {
      const response = await requestListWeights(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.period, expectedOutput3.period);
      assert.equal(response.body.change_kg, expectedOutput3.changeKg);
      assert.equal(response.body.records.length, expectedOutput3.count);
    });

    const inputData4 = { period: "year" }; // 不正な期間
    const expectedOutput4 = { status: 400, code: "INVALID_PERIOD" };
    it("ケース4：不正な期間を指定したとき、400 INVALID_PERIOD を返すことを確認する", async () => {
      const response = await requestListWeights(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });

    const inputData5 = { seed: createWeightSeed({ mapWeightLogsByUserId: {} }) };
    const expectedOutput5 = { status: 200, latestWeightKg: null, changeKg: null, count: 0 };
    it("ケース5：体重記録が0件のとき、最新体重と変化量が null で空配列を返すことを確認する", async () => {
      const response = await requestListWeights(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      assert.equal(response.body.latest_weight_kg, expectedOutput5.latestWeightKg);
      assert.equal(response.body.change_kg, expectedOutput5.changeKg);
      assert.equal(response.body.records.length, expectedOutput5.count);
    });
  });
});
