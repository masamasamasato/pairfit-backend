import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createWeightSeed, requestSaveWeight } from "./helpers/weight";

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

    const inputData7 = {
      userId: "usr_other",
      body: { recorded_date: "2026-12-28", weight_kg: 70.5, user_id: "usr_me" }, // 本文の偽装 user_id は無視し JWT sub へ保存
      seed: createWeightSeed({
        mapWeightLogsByUserId: {
          usr_me: [{ recordedDate: "2026-12-28", weightKg: 64.0 }],
          usr_other: [],
        },
      }),
    };
    const expectedOutput7 = { status: 201, weightKg: 70.5, meWeightKg: 64.0 };
    it("ケース7：別ユーザーの JWT で本文に他人の user_id を混ぜても、本人の記録だけ保存され他人の記録が上書きされないことを確認する", async () => {
      const response = await requestSaveWeight(inputData7);
      assert.equal(response.status, expectedOutput7.status);
      assert.equal(response.body.weight_kg, expectedOutput7.weightKg);
      const listMe = await response.repository.listWeightLogs({ userId: "usr_me" });
      const listOther = await response.repository.listWeightLogs({ userId: "usr_other" });
      assert.equal(listMe[0]?.weightKg, expectedOutput7.meWeightKg);
      assert.equal(listOther[0]?.weightKg, expectedOutput7.weightKg);
    });

    const inputData8 = { rawBody: "not-json" };
    const expectedOutput8 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース8：不正な JSON 本文のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestSaveWeight(inputData8);
      assert.equal(response.status, expectedOutput8.status);
      assert.equal(response.body.code, expectedOutput8.code);
    });

    const inputData9 = { body: { recorded_date: "2026-12-28", weight_kg: "64.2" } };
    const expectedOutput9 = { status: 400, code: "INVALID_WEIGHT" };
    it("ケース9：weight_kg が数値でないとき、400 INVALID_WEIGHT を返すことを確認する", async () => {
      const response = await requestSaveWeight(inputData9);
      assert.equal(response.status, expectedOutput9.status);
      assert.equal(response.body.code, expectedOutput9.code);
    });

    const inputData10 = {}; // 本文なし
    const expectedOutput10 = { status: 400, code: "INVALID_REQUEST", count: 6, weightKg: 65.5 };
    it("ケース10：本文がないとき、400 INVALID_REQUEST を返し既存の記録が変わらないことを確認する", async () => {
      const response = await requestSaveWeight(inputData10);
      assert.equal(response.status, expectedOutput10.status);
      assert.equal(response.body.code, expectedOutput10.code);
      const listLogs = await response.repository.listWeightLogs({ userId: "usr_me" });
      assert.equal(listLogs.length, expectedOutput10.count);
      assert.equal(listLogs.find((item) => item.recordedDate === "2026-12-30")?.weightKg, expectedOutput10.weightKg);
    });

    const inputData11 = { body: { weight_kg: 65.0 } }; // recorded_date なし
    const expectedOutput11 = { status: 400, code: "INVALID_REQUEST", count: 6 };
    it("ケース11：recorded_date がないとき、400 INVALID_REQUEST を返し既存の記録が変わらないことを確認する", async () => {
      const response = await requestSaveWeight(inputData11);
      assert.equal(response.status, expectedOutput11.status);
      assert.equal(response.body.code, expectedOutput11.code);
      const listLogs = await response.repository.listWeightLogs({ userId: "usr_me" });
      assert.equal(listLogs.length, expectedOutput11.count);
    });

    const inputData12 = { body: { recorded_date: "2026-12-30" } }; // weight_kg なし
    const expectedOutput12 = { status: 400, code: "INVALID_WEIGHT", count: 6, weightKg: 65.5 };
    it("ケース12：weight_kg がないとき、400 INVALID_WEIGHT を返し既存の記録が変わらないことを確認する", async () => {
      const response = await requestSaveWeight(inputData12);
      assert.equal(response.status, expectedOutput12.status);
      assert.equal(response.body.code, expectedOutput12.code);
      const listLogs = await response.repository.listWeightLogs({ userId: "usr_me" });
      assert.equal(listLogs.length, expectedOutput12.count);
      assert.equal(listLogs.find((item) => item.recordedDate === "2026-12-30")?.weightKg, expectedOutput12.weightKg);
    });
  });
});
