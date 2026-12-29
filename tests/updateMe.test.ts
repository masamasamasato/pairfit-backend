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

  describe("体重", () => {
    const inputData1 = { body: { current_weight_kg: 19.9 } };
    const expectedOutput1 = { status: 400, code: "INVALID_REQUEST", listWeightsKg: [66, 65] };
    it("ケース1：体重が 19.9kg のとき、400 INVALID_REQUEST を返し元の記録が残ることを確認する", async () => {
      const response = await requestUpdateMe(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
      assert.deepEqual((await response.repository.listWeightLogs({ userId: "usr_me" })).map((log) => log.weightKg), expectedOutput1.listWeightsKg);
    });

    const inputData2 = { body: { current_weight_kg: 20 } };
    const expectedOutput2 = { status: 200, current_weight_kg: 20 };
    it("ケース2：体重が 20kg のとき、更新に成功して 20kg が保存されることを確認する", async () => {
      const response = await requestUpdateMe(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.current_weight_kg, expectedOutput2.current_weight_kg);
    });

    const inputData3 = { body: { current_weight_kg: 300 } };
    const expectedOutput3 = { status: 200, current_weight_kg: 300 };
    it("ケース3：体重が 300kg のとき、更新に成功して 300kg が保存されることを確認する", async () => {
      const response = await requestUpdateMe(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.current_weight_kg, expectedOutput3.current_weight_kg);
    });

    const inputData4 = { body: { current_weight_kg: 300.1 } };
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST", listWeightsKg: [66, 65] };
    it("ケース4：体重が 300.1kg のとき、400 INVALID_REQUEST を返し元の記録が残ることを確認する", async () => {
      const response = await requestUpdateMe(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
      assert.deepEqual((await response.repository.listWeightLogs({ userId: "usr_me" })).map((log) => log.weightKg), expectedOutput4.listWeightsKg);
    });
  });

  describe("目標体重", () => {
    const inputData1 = { body: { target_weight_kg: 19.9 } };
    const expectedOutput1 = { status: 400, code: "INVALID_REQUEST", targetWeightKg: 60 };
    it("ケース1：目標体重が 19.9kg のとき、400 INVALID_REQUEST を返し元の記録が残ることを確認する", async () => {
      const response = await requestUpdateMe(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.code, expectedOutput1.code);
      assert.equal((await response.repository.findUser({ userId: "usr_me" }))?.targetWeightKg, expectedOutput1.targetWeightKg);
    });

    const inputData2 = { body: { target_weight_kg: 20 } };
    const expectedOutput2 = { status: 200, target_weight_kg: 20 };
    it("ケース2：目標体重が 20kg のとき、更新に成功して 20kg が保存されることを確認する", async () => {
      const response = await requestUpdateMe(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.target_weight_kg, expectedOutput2.target_weight_kg);
    });

    const inputData3 = { body: { target_weight_kg: 300 } };
    const expectedOutput3 = { status: 200, target_weight_kg: 300 };
    it("ケース3：目標体重が 300kg のとき、更新に成功して 300kg が保存されることを確認する", async () => {
      const response = await requestUpdateMe(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.target_weight_kg, expectedOutput3.target_weight_kg);
    });

    const inputData4 = { body: { target_weight_kg: 300.1 } };
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST", targetWeightKg: 60 };
    it("ケース4：目標体重が 300.1kg のとき、400 INVALID_REQUEST を返し元の記録が残ることを確認する", async () => {
      const response = await requestUpdateMe(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
      assert.equal((await response.repository.findUser({ userId: "usr_me" }))?.targetWeightKg, expectedOutput4.targetWeightKg);
    });
  });

  describe("ユーザー名の文字数", () => {
    const inputData1 = { body: { name: "　" + "あ".repeat(20) + " " } };
    const expectedOutput1 = { status: 200, name: "あ".repeat(20) };
    it("ケース1：ユーザー名の前後に空白があり、全角文字が 20 文字のとき、空白を除いて保存することを確認する", async () => {
      const response = await requestUpdateMe(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.name, expectedOutput1.name);
    });

    const inputData2 = { body: { name: "あ".repeat(21) } };
    const expectedOutput2 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース2：ユーザー名が全角文字 21 文字のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateMe(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { body: { name: "　" + "😀".repeat(20) + " " } };
    const expectedOutput3 = { status: 200, name: "😀".repeat(20) };
    it("ケース3：ユーザー名の前後に空白があり、絵文字が 20 文字のとき、空白を除いて保存することを確認する", async () => {
      const response = await requestUpdateMe(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.name, expectedOutput3.name);
    });

    const inputData4 = { body: { name: "😀".repeat(21) } };
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース4：ユーザー名が絵文字 21 文字のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateMe(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });
  });

  describe("居住エリアの文字数", () => {
    const inputData1 = { body: { area: "　" + "あ".repeat(50) + " " } };
    const expectedOutput1 = { status: 200, area: "あ".repeat(50) };
    it("ケース1：居住エリアの前後に空白があり、全角文字が 50 文字のとき、空白を除いて保存することを確認する", async () => {
      const response = await requestUpdateMe(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.body.area, expectedOutput1.area);
    });

    const inputData2 = { body: { area: "あ".repeat(51) } };
    const expectedOutput2 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース2：居住エリアが全角文字 51 文字のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateMe(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.body.code, expectedOutput2.code);
    });

    const inputData3 = { body: { area: "　" + "😀".repeat(50) + " " } };
    const expectedOutput3 = { status: 200, area: "😀".repeat(50) };
    it("ケース3：居住エリアの前後に空白があり、絵文字が 50 文字のとき、空白を除いて保存することを確認する", async () => {
      const response = await requestUpdateMe(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.body.area, expectedOutput3.area);
    });

    const inputData4 = { body: { area: "😀".repeat(51) } };
    const expectedOutput4 = { status: 400, code: "INVALID_REQUEST" };
    it("ケース4：居住エリアが絵文字 51 文字のとき、400 INVALID_REQUEST を返すことを確認する", async () => {
      const response = await requestUpdateMe(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.body.code, expectedOutput4.code);
    });
  });
});
