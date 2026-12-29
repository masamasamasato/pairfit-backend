import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createMeSeed, requestUpdateMe } from "./helpers/me";

describe("プロフィール更新", () => {
  describe("認証", () => {
    const inputData1 = { userId: undefined, body: { name: "まさと" } };
    const expectedOutput1 = { status: 401, code: "UNAUTHORIZED" };
    it("ケース1：認証情報がないとき、401 UNAUTHORIZED を返すことを確認する", async () => {
      const response = await requestUpdateMe(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });
  });

  describe("初回登録とイメージカラー自動設定", () => {
    const inputData1 = {
      userId: "usr_new",
      seed: createMeSeed({ listUsers: [], listPairs: [], mapWeightLogsByUserId: {} }),
      body: { name: "はるか", gender: "female", height_cm: 160, current_weight_kg: 52.3, target_weight_kg: 49.0, area: "神奈川県" },
    };
    const expectedOutput1 = { status: 200, color_code: "#C25934", current_weight_kg: 52.3, target_weight_kg: 49.0, profile_registered: true };
    it("ケース1：女性でカラーを省略して初回登録したとき、初期カラー #C25934 が設定され当日体重が保存されることを確認する", async () => {
      const response = await requestUpdateMe(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.color_code, expectedOutput1.color_code);
      assert.equal(response.body.current_weight_kg, expectedOutput1.current_weight_kg);
      assert.equal(response.body.target_weight_kg, expectedOutput1.target_weight_kg);
      assert.equal(response.body.profile_registered, expectedOutput1.profile_registered);
      const listLogs = await response.repository.listWeightLogs({ userId: "usr_new" });
      assert.equal(listLogs.length, 1);
      assert.equal(listLogs[0]?.recordedDate, "2026-12-28");
      assert.equal(listLogs[0]?.weightKg, 52.3);
    });

    const inputData2 = {
      userId: "usr_new_male",
      seed: createMeSeed({ listUsers: [], listPairs: [], mapWeightLogsByUserId: {} }),
      body: { name: "たろう", gender: "male", height_cm: 175 },
    };
    const expectedOutput2 = { status: 200, color_code: "#3A668C" };
    it("ケース2：男性でカラーを省略したとき、初期カラー #3A668C が設定されることを確認する", async () => {
      const response = await requestUpdateMe(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.color_code, expectedOutput2.color_code);
    });

    const inputData3 = {
      userId: "usr_new_other",
      seed: createMeSeed({ listUsers: [], listPairs: [], mapWeightLogsByUserId: {} }),
      body: { name: "ゆう", gender: "other", height_cm: 168 },
    };
    const expectedOutput3 = { status: 200, color_code: "#3D6E5E" };
    it("ケース3：その他でカラーを省略したとき、初期カラー #3D6E5E が設定されることを確認する", async () => {
      const response = await requestUpdateMe(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.color_code, expectedOutput3.color_code);
    });
  });

  describe("部分更新", () => {
    const inputData1 = { body: { color_code: "#6B5A8E" } };
    const expectedOutput1 = { status: 200, name: "まさと", height_cm: 170, color_code: "#6B5A8E" };
    it("ケース1：イメージカラーだけを送ったとき、ほかの項目を保ったまま更新されることを確認する", async () => {
      const response = await requestUpdateMe(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.name, expectedOutput1.name);
      assert.equal(response.body.height_cm, expectedOutput1.height_cm);
      assert.equal(response.body.color_code, expectedOutput1.color_code);
    });

    const inputData2 = { body: { area: null, target_weight_kg: null } };
    const expectedOutput2 = { status: 200, area: null, target_weight_kg: null };
    it("ケース2：居住エリアと目標体重に null を送ったとき、未設定に更新されることを確認する", async () => {
      const response = await requestUpdateMe(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.area, expectedOutput2.area);
      assert.equal(response.body.target_weight_kg, expectedOutput2.target_weight_kg);
    });
  });

  describe("入力値の境界値と不正値", () => {
    const inputData1 = { rawBody: "not-json" };
    const expectedOutput1 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース1：本文が不正な JSON のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateMe(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
    });

    const inputData2 = { body: { name: "あ".repeat(20) } }; // 上限ちょうど（20文字）
    const expectedOutput2 = { status: 200 };
    it("ケース2：ユーザー名が20文字のとき、更新に成功することを確認する", async () => {
      const response = await requestUpdateMe(inputData2);
      assert.equal(response.status, expectedOutput2.status);
    });

    const inputData3 = { body: { name: "あ".repeat(21) } }; // 上限超過（21文字）
    const expectedOutput3 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース3：ユーザー名が21文字のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateMe(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.code, expectedOutput3.code);
    });

    const inputData4 = { body: { name: "   " } }; // 空白のみ
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース4：ユーザー名が空白のみのとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateMe(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });

    const inputData5 = { body: { height_cm: 50 } }; // 下限ちょうど
    const expectedOutput5 = { status: 200, height_cm: 50 };
    it("ケース5：身長が下限の 50cm のとき、更新に成功することを確認する", async () => {
      const response = await requestUpdateMe(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      assert.equal(response.body.height_cm, expectedOutput5.height_cm);
    });

    const inputData6 = { body: { height_cm: 49.9 } }; // 下限未満
    const expectedOutput6 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース6：身長が 49.9cm のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateMe(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      assert.equal(response.body.code, expectedOutput6.code);
    });

    const inputData7 = { body: { height_cm: 250 } }; // 上限ちょうど
    const expectedOutput7 = { status: 200, height_cm: 250 };
    it("ケース7：身長が上限の 250cm のとき、更新に成功することを確認する", async () => {
      const response = await requestUpdateMe(inputData7);
      assert.equal(response.status, expectedOutput7.status);
      assert.equal(response.body.height_cm, expectedOutput7.height_cm);
    });

    const inputData8 = { body: { height_cm: 250.1 } }; // 上限超過
    const expectedOutput8 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース8：身長が 250.1cm のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateMe(inputData8);
      assert.equal(response.status, expectedOutput8.status);
      assert.equal(response.body.code, expectedOutput8.code);
    });

    const inputData9 = { body: { color_code: "#000000" } }; // 6色外
    const expectedOutput9 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース9：許可されていないイメージカラーのとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateMe(inputData9);
      assert.equal(response.status, expectedOutput9.status);
      assert.equal(response.body.code, expectedOutput9.code);
    });

    const inputData10 = { body: { current_weight_kg: 62.15 } }; // 0.1kg単位でない
    const expectedOutput10 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース10：現在の体重が 0.1kg 単位でないとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateMe(inputData10);
      assert.equal(response.status, expectedOutput10.status);
      assert.equal(response.body.code, expectedOutput10.code);
    });
  });
});
