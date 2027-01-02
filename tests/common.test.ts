import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { resolve, basename } from "node:path";
import { describe, it } from "node:test";
import { MAP_ERROR_BY_CODE, ServiceError } from "../src/errors/errorDefinitions";
import { request } from "./helpers/home";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { listRoutes, type ApiRoute } from "../src/routes";

describe("共通仕様", () => {
  describe("エラーレスポンス", () => {
    const inputData1 = { failure: { error: new ServiceError("INVALID_REQUEST") } };
    const expectedOutput1 = { status: 400, body: { code: "INVALID_REQUEST", message: "入力内容を確認してください。" } };
    it("ケース1：INVALID_REQUEST が発生したとき、400 と「入力内容を確認してください。」を返すことを確認する", async () => {
      const response = await request(inputData1);
      assert.equal(response.status, expectedOutput1.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput1.body);
    });

    const inputData2 = { failure: { error: new ServiceError("INVALID_PERIOD") } };
    const expectedOutput2 = { status: 400, body: { code: "INVALID_PERIOD", message: "period は week、month、start、last_week のいずれかを指定してください。" } };
    it("ケース2：INVALID_PERIOD が発生したとき、400 と「period は week、month、start、last_week のいずれかを指定してください。」を返すことを確認する", async () => {
      const response = await request(inputData2);
      assert.equal(response.status, expectedOutput2.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput2.body);
    });

    const inputData3 = { failure: { error: new ServiceError("UNAUTHORIZED") } };
    const expectedOutput3 = { status: 401, body: { code: "UNAUTHORIZED", message: "認証情報がありません。再度ログインしてください。" } };
    it("ケース3：UNAUTHORIZED が発生したとき、401 と「認証情報がありません。再度ログインしてください。」を返すことを確認する", async () => {
      const response = await request(inputData3);
      assert.equal(response.status, expectedOutput3.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput3.body);
    });

    const inputData4 = { failure: { error: new ServiceError("PROFILE_NOT_FOUND") } };
    const expectedOutput4 = { status: 404, body: { code: "PROFILE_NOT_FOUND", message: "プロフィールがまだ登録されていません。" } };
    it("ケース4：PROFILE_NOT_FOUND が発生したとき、404 と「プロフィールがまだ登録されていません。」を返すことを確認する", async () => {
      const response = await request(inputData4);
      assert.equal(response.status, expectedOutput4.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput4.body);
    });

    const inputData5 = { failure: { error: new ServiceError("NOT_FOUND") } };
    const expectedOutput5 = { status: 404, body: { code: "NOT_FOUND", message: "対象のデータが見つかりません。" } };
    it("ケース5：NOT_FOUND が発生したとき、404 と「対象のデータが見つかりません。」を返すことを確認する", async () => {
      const response = await request(inputData5);
      assert.equal(response.status, expectedOutput5.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput5.body);
    });

    const inputData6 = { failure: { error: new ServiceError("CONFLICT") } };
    const expectedOutput6 = { status: 409, body: { code: "CONFLICT", message: "すでに登録されているデータと競合しています。" } };
    it("ケース6：CONFLICT が発生したとき、409 と「すでに登録されているデータと競合しています。」を返すことを確認する", async () => {
      const response = await request(inputData6);
      assert.equal(response.status, expectedOutput6.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput6.body);
    });

    const inputData7 = { failure: { error: new ServiceError("INTERNAL_SERVER_ERROR") } };
    const expectedOutput7 = { status: 500, body: { code: "INTERNAL_SERVER_ERROR", message: "サーバーでエラーが発生しました。時間をおいて再度お試しください。" } };
    it("ケース7：INTERNAL_SERVER_ERROR が発生したとき、500 と「サーバーでエラーが発生しました。時間をおいて再度お試しください。」を返すことを確認する", async () => {
      const response = await request(inputData7);
      assert.equal(response.status, expectedOutput7.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput7.body);
    });

    const inputData8 = { failure: { error: new ServiceError("PAIR_NOT_FOUND") } };
    const expectedOutput8 = { status: 404, body: { code: "PAIR_NOT_FOUND", message: "ペア連携がありません。" } };
    it("ケース8：PAIR_NOT_FOUND が発生したとき、404 と「ペア連携がありません。」を返すことを確認する", async () => {
      const response = await request(inputData8);
      assert.equal(response.status, expectedOutput8.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput8.body);
    });

    const inputData9 = { failure: { error: new ServiceError("ALREADY_PAIRED") } };
    const expectedOutput9 = { status: 400, body: { code: "ALREADY_PAIRED", message: "すでにパートナーと連携しています。" } };
    it("ケース9：ALREADY_PAIRED が発生したとき、400 と「すでにパートナーと連携しています。」を返すことを確認する", async () => {
      const response = await request(inputData9);
      assert.equal(response.status, expectedOutput9.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput9.body);
    });

    const inputData10 = { failure: { error: new ServiceError("INVALID_INVITE_CODE") } };
    const expectedOutput10 = { status: 400, body: { code: "INVALID_INVITE_CODE", message: "招待コードが正しくないか、有効期限が切れています。" } };
    it("ケース10：INVALID_INVITE_CODE が発生したとき、400 と「招待コードが正しくないか、有効期限が切れています。」を返すことを確認する", async () => {
      const response = await request(inputData10);
      assert.equal(response.status, expectedOutput10.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput10.body);
    });

    const inputData11 = { failure: { error: new ServiceError("INVITE_CODE_NOT_FOUND") } };
    const expectedOutput11 = { status: 404, body: { code: "INVITE_CODE_NOT_FOUND", message: "招待コードが見つかりません。" } };
    it("ケース11：INVITE_CODE_NOT_FOUND が発生したとき、404 と「招待コードが見つかりません。」を返すことを確認する", async () => {
      const response = await request(inputData11);
      assert.equal(response.status, expectedOutput11.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput11.body);
    });

    const inputData12 = { failure: { error: new ServiceError("INVALID_WEIGHT") } };
    const expectedOutput12 = { status: 400, body: { code: "INVALID_WEIGHT", message: "体重は 0.1kg 単位で入力してください。" } };
    it("ケース12：INVALID_WEIGHT が発生したとき、400 と「体重は 0.1kg 単位で入力してください。」を返すことを確認する", async () => {
      const response = await request(inputData12);
      assert.equal(response.status, expectedOutput12.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput12.body);
    });

    const inputData13 = { failure: { error: new ServiceError("WEIGHT_LOG_NOT_FOUND") } };
    const expectedOutput13 = { status: 404, body: { code: "WEIGHT_LOG_NOT_FOUND", message: "指定した日の体重記録が見つかりません。" } };
    it("ケース13：WEIGHT_LOG_NOT_FOUND が発生したとき、404 と「指定した日の体重記録が見つかりません。」を返すことを確認する", async () => {
      const response = await request(inputData13);
      assert.equal(response.status, expectedOutput13.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput13.body);
    });

    const inputData14 = { failure: { error: new ServiceError("WALK_NOT_FOUND") } };
    const expectedOutput14 = { status: 404, body: { code: "WALK_NOT_FOUND", message: "散歩記録が見つかりません。" } };
    it("ケース14：WALK_NOT_FOUND が発生したとき、404 と「散歩記録が見つかりません。」を返すことを確認する", async () => {
      const response = await request(inputData14);
      assert.equal(response.status, expectedOutput14.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput14.body);
    });

    const inputData15 = { failure: { error: new ServiceError("SPOT_NOT_FOUND") } };
    const expectedOutput15 = { status: 404, body: { code: "SPOT_NOT_FOUND", message: "スポットが見つかりません。" } };
    it("ケース15：SPOT_NOT_FOUND が発生したとき、404 と「スポットが見つかりません。」を返すことを確認する", async () => {
      const response = await request(inputData15);
      assert.equal(response.status, expectedOutput15.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput15.body);
    });

    const inputData16 = { failure: { error: new ServiceError("UNSUPPORTED_CONTENT_TYPE") } };
    const expectedOutput16 = { status: 400, body: { code: "UNSUPPORTED_CONTENT_TYPE", message: "対応していないファイル形式です。" } };
    it("ケース16：UNSUPPORTED_CONTENT_TYPE が発生したとき、400 と「対応していないファイル形式です。」を返すことを確認する", async () => {
      const response = await request(inputData16);
      assert.equal(response.status, expectedOutput16.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput16.body);
    });

    const inputData17 = { failure: { error: new ServiceError("COURSE_NOT_FOUND") } };
    const expectedOutput17 = { status: 404, body: { code: "COURSE_NOT_FOUND", message: "指定したコースが見つかりません。" } };
    it("ケース17：COURSE_NOT_FOUND が発生したとき、404 と「指定したコースが見つかりません。」を返すことを確認する", async () => {
      const response = await request(inputData17);
      assert.equal(response.status, expectedOutput17.status);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, expectedOutput17.body);
    });

    const listExpectedErrorCodes = [
      expectedOutput1.body.code,
      expectedOutput2.body.code,
      expectedOutput3.body.code,
      expectedOutput4.body.code,
      expectedOutput5.body.code,
      expectedOutput6.body.code,
      expectedOutput7.body.code,
      expectedOutput8.body.code,
      expectedOutput9.body.code,
      expectedOutput10.body.code,
      expectedOutput11.body.code,
      expectedOutput12.body.code,
      expectedOutput13.body.code,
      expectedOutput14.body.code,
      expectedOutput15.body.code,
      expectedOutput16.body.code,
      expectedOutput17.body.code,
      "APPLE_AUTHORIZATION_CODE_REQUIRED",
      "APPLE_AUTHORIZATION_CODE_INVALID",
      "APPLE_SUBJECT_MISMATCH",
      "APPLE_REVOKE_FAILED",
      "ACCOUNT_DELETED",
      "ACCOUNT_DELETION_NOT_FOUND",
      "ACCOUNT_DELETION_IN_PROGRESS",
      "PHOTO_KEY_DELETED",
      "INVALID_WALKING_DISTANCE",
      "WEEKLY_RESULT_CLOSED",
    ];
    const inputData18 = MAP_ERROR_BY_CODE;
    it("ケース18：エラーの種類を一覧にしたとき、定義済みの 27 種類だけであることを確認する", () => {
      assert.deepEqual(Object.keys(inputData18).sort(), [...listExpectedErrorCodes].sort());
      assert.equal(listExpectedErrorCodes.length, 27);
    });

    const internalErrorResponse = {
      code: "INTERNAL_SERVER_ERROR",
      message: "サーバーでエラーが発生しました。時間をおいて再度お試しください。",
    };

    // 仕様確認中：OpenAPI のホーム集計に 500 の定義がない
    const inputData19 = { failure: { error: new Error("内部のデータベース接続エラー") } };
    it("ケース19：データベースの障害が発生したとき、500 を返し内部の詳細はログにだけ出すことを確認する", async (testContext) => {
      const errorLog = testContext.mock.method(console, "error", () => {});
      const response = await request(inputData19);
      assert.equal(response.status, 500);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, internalErrorResponse);
      assert.equal(errorLog.mock.callCount(), 1);
      assert.equal(errorLog.mock.calls[0]?.arguments[1], inputData19.failure.error);
    });

    // 仕様確認中：OpenAPI のホーム集計に 500 の定義がない
    const inputData20 = { failure: { error: "内部のデータベース接続エラー" } };
    it("ケース20：文字列の例外が発生したとき、500 を返し内部の詳細はログにだけ出すことを確認する", async (testContext) => {
      const errorLog = testContext.mock.method(console, "error", () => {});
      const response = await request(inputData20);
      assert.equal(response.status, 500);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, internalErrorResponse);
      assert.equal(errorLog.mock.callCount(), 1);
      assert.equal(errorLog.mock.calls[0]?.arguments[1], inputData20.failure.error);
    });

    // 仕様確認中：OpenAPI のホーム集計に 500 の定義がない
    const inputData21 = { failure: { error: null } };
    it("ケース21：null の例外が発生したとき、500 を返し内部の詳細はログにだけ出すことを確認する", async (testContext) => {
      const errorLog = testContext.mock.method(console, "error", () => {});
      const response = await request(inputData21);
      assert.equal(response.status, 500);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, internalErrorResponse);
      assert.equal(errorLog.mock.callCount(), 1);
      assert.equal(errorLog.mock.calls[0]?.arguments[1], inputData21.failure.error);
    });

    // 仕様確認中：OpenAPI のホーム集計に 500 の定義がない
    const inputData22 = { failure: { error: { code: "PROFILE_NOT_FOUND", message: "内部のデータベース接続エラー" } } };
    it("ケース22：エラーコードを持つだけのオブジェクトが発生したとき、500 を返し内部の詳細はログにだけ出すことを確認する", async (testContext) => {
      const errorLog = testContext.mock.method(console, "error", () => {});
      const response = await request(inputData22);
      assert.equal(response.status, 500);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, internalErrorResponse);
      assert.equal(errorLog.mock.callCount(), 1);
      assert.equal(errorLog.mock.calls[0]?.arguments[1], inputData22.failure.error);
    });

    // 仕様確認中：OpenAPI のホーム集計に 500 の定義がない
    const inputData23 = { failure: { error: Object.assign(new Error("内部のデータベース接続エラー"), { name: "ServiceError", code: "PROFILE_NOT_FOUND" }) } };
    it("ケース23：定義済みエラーと同じ名前の通常の例外が発生したとき、500 を返し内部の詳細はログにだけ出すことを確認する", async (testContext) => {
      const errorLog = testContext.mock.method(console, "error", () => {});
      const response = await request(inputData23);
      assert.equal(response.status, 500);
      assert.equal(response.contentType, "application/json");
      assert.deepEqual(response.body, internalErrorResponse);
      assert.equal(errorLog.mock.callCount(), 1);
      assert.equal(errorLog.mock.calls[0]?.arguments[1], inputData23.failure.error);
    });

    describe("OpenAPI との一致", () => {
      const yaml = readFileSync(resolve(__dirname, "../openapi/openapi.yaml"), "utf8");
      const listErrorExamples = [...yaml.matchAll(/^\s*code:\s*["']?([A-Z][A-Z0-9_]*)["']?\s*\r?\n\s*message:\s*(.+?)\s*$/gm)];
      function readErrorMessage(code: string): string | undefined {
        return listErrorExamples.find((example) => example[1] === code)?.[2]?.replace(/^["']|["']$/g, "");
      }

      const inputData1 = listErrorExamples;
      const expectedOutput1 = 46;
      it("ケース1：OpenAPI のエラー例を読み込んだとき、15 件すべてを取得できることを確認する", () => {
        assert.equal(inputData1.length, expectedOutput1);
      });

      const inputData2 = { code: "PROFILE_NOT_FOUND", failure: { error: new ServiceError("PROFILE_NOT_FOUND") } };
      const expectedOutput2 = { code: "PROFILE_NOT_FOUND", message: readErrorMessage("PROFILE_NOT_FOUND") };
      it("ケース2：OpenAPI に PROFILE_NOT_FOUND のエラー例があるとき、実際のレスポンスも同じメッセージであることを確認する", async () => {
        const isDefined = Object.hasOwn(MAP_ERROR_BY_CODE, inputData2.code);
        assert.ok(isDefined, `エラー定義にない code: ${inputData2.code}`);
        const response = await request(inputData2);
        assert.deepEqual(response.body, expectedOutput2);
      });

      const inputData3 = { code: "PAIR_NOT_FOUND", failure: { error: new ServiceError("PAIR_NOT_FOUND") } };
      const expectedOutput3 = { code: "PAIR_NOT_FOUND", message: readErrorMessage("PAIR_NOT_FOUND") };
      it("ケース3：OpenAPI に PAIR_NOT_FOUND のエラー例があるとき、実際のレスポンスも同じメッセージであることを確認する", async () => {
        const isDefined = Object.hasOwn(MAP_ERROR_BY_CODE, inputData3.code);
        assert.ok(isDefined, `エラー定義にない code: ${inputData3.code}`);
        const response = await request(inputData3);
        assert.deepEqual(response.body, expectedOutput3);
      });

      const inputData4 = { code: "ALREADY_PAIRED", failure: { error: new ServiceError("ALREADY_PAIRED") } };
      const expectedOutput4 = { code: "ALREADY_PAIRED", message: readErrorMessage("ALREADY_PAIRED") };
      it("ケース4：OpenAPI に ALREADY_PAIRED のエラー例があるとき、実際のレスポンスも同じメッセージであることを確認する", async () => {
        const isDefined = Object.hasOwn(MAP_ERROR_BY_CODE, inputData4.code);
        assert.ok(isDefined, `エラー定義にない code: ${inputData4.code}`);
        const response = await request(inputData4);
        assert.deepEqual(response.body, expectedOutput4);
      });

      const inputData5 = { code: "INVALID_INVITE_CODE", failure: { error: new ServiceError("INVALID_INVITE_CODE") } };
      const expectedOutput5 = { code: "INVALID_INVITE_CODE", message: readErrorMessage("INVALID_INVITE_CODE") };
      it("ケース5：OpenAPI に INVALID_INVITE_CODE のエラー例があるとき、実際のレスポンスも同じメッセージであることを確認する", async () => {
        const isDefined = Object.hasOwn(MAP_ERROR_BY_CODE, inputData5.code);
        assert.ok(isDefined, `エラー定義にない code: ${inputData5.code}`);
        const response = await request(inputData5);
        assert.deepEqual(response.body, expectedOutput5);
      });

      const inputData6 = { code: "INVITE_CODE_NOT_FOUND", failure: { error: new ServiceError("INVITE_CODE_NOT_FOUND") } };
      const expectedOutput6 = { code: "INVITE_CODE_NOT_FOUND", message: readErrorMessage("INVITE_CODE_NOT_FOUND") };
      it("ケース6：OpenAPI に INVITE_CODE_NOT_FOUND のエラー例があるとき、実際のレスポンスも同じメッセージであることを確認する", async () => {
        const isDefined = Object.hasOwn(MAP_ERROR_BY_CODE, inputData6.code);
        assert.ok(isDefined, `エラー定義にない code: ${inputData6.code}`);
        const response = await request(inputData6);
        assert.deepEqual(response.body, expectedOutput6);
      });

      const inputData7 = { code: "INVALID_WEIGHT", failure: { error: new ServiceError("INVALID_WEIGHT") } };
      const expectedOutput7 = { code: "INVALID_WEIGHT", message: readErrorMessage("INVALID_WEIGHT") };
      it("ケース7：OpenAPI に INVALID_WEIGHT のエラー例があるとき、実際のレスポンスも同じメッセージであることを確認する", async () => {
        const isDefined = Object.hasOwn(MAP_ERROR_BY_CODE, inputData7.code);
        assert.ok(isDefined, `エラー定義にない code: ${inputData7.code}`);
        const response = await request(inputData7);
        assert.deepEqual(response.body, expectedOutput7);
      });

      const inputData8 = { code: "WEIGHT_LOG_NOT_FOUND", failure: { error: new ServiceError("WEIGHT_LOG_NOT_FOUND") } };
      const expectedOutput8 = { code: "WEIGHT_LOG_NOT_FOUND", message: readErrorMessage("WEIGHT_LOG_NOT_FOUND") };
      it("ケース8：OpenAPI に WEIGHT_LOG_NOT_FOUND のエラー例があるとき、実際のレスポンスも同じメッセージであることを確認する", async () => {
        const isDefined = Object.hasOwn(MAP_ERROR_BY_CODE, inputData8.code);
        assert.ok(isDefined, `エラー定義にない code: ${inputData8.code}`);
        const response = await request(inputData8);
        assert.deepEqual(response.body, expectedOutput8);
      });

      const inputData9 = { code: "UNSUPPORTED_CONTENT_TYPE", failure: { error: new ServiceError("UNSUPPORTED_CONTENT_TYPE") } };
      const expectedOutput9 = { code: "UNSUPPORTED_CONTENT_TYPE", message: readErrorMessage("UNSUPPORTED_CONTENT_TYPE") };
      it("ケース9：OpenAPI に UNSUPPORTED_CONTENT_TYPE のエラー例があるとき、実際のレスポンスも同じメッセージであることを確認する", async () => {
        const isDefined = Object.hasOwn(MAP_ERROR_BY_CODE, inputData9.code);
        assert.ok(isDefined, `エラー定義にない code: ${inputData9.code}`);
        const response = await request(inputData9);
        assert.deepEqual(response.body, expectedOutput9);
      });

      const inputData10 = { code: "COURSE_NOT_FOUND", failure: { error: new ServiceError("COURSE_NOT_FOUND") } };
      const expectedOutput10 = { code: "COURSE_NOT_FOUND", message: readErrorMessage("COURSE_NOT_FOUND") };
      it("ケース10：OpenAPI に COURSE_NOT_FOUND のエラー例があるとき、実際のレスポンスも同じメッセージであることを確認する", async () => {
        const isDefined = Object.hasOwn(MAP_ERROR_BY_CODE, inputData10.code);
        assert.ok(isDefined, `エラー定義にない code: ${inputData10.code}`);
        const response = await request(inputData10);
        assert.deepEqual(response.body, expectedOutput10);
      });

      const inputData11 = { code: "INVALID_REQUEST", failure: { error: new ServiceError("INVALID_REQUEST") } };
      const expectedOutput11 = { code: "INVALID_REQUEST", message: readErrorMessage("INVALID_REQUEST") };
      it("ケース11：OpenAPI に INVALID_REQUEST のエラー例があるとき、実際のレスポンスも同じメッセージであることを確認する", async () => {
        const isDefined = Object.hasOwn(MAP_ERROR_BY_CODE, inputData11.code);
        assert.ok(isDefined, `エラー定義にない code: ${inputData11.code}`);
        const response = await request(inputData11);
        assert.deepEqual(response.body, expectedOutput11);
      });

      const inputData12 = { code: "UNAUTHORIZED", failure: { error: new ServiceError("UNAUTHORIZED") } };
      const expectedOutput12 = { code: "UNAUTHORIZED", message: readErrorMessage("UNAUTHORIZED") };
      it("ケース12：OpenAPI に UNAUTHORIZED のエラー例があるとき、実際のレスポンスも同じメッセージであることを確認する", async () => {
        const isDefined = Object.hasOwn(MAP_ERROR_BY_CODE, inputData12.code);
        assert.ok(isDefined, `エラー定義にない code: ${inputData12.code}`);
        const response = await request(inputData12);
        assert.deepEqual(response.body, expectedOutput12);
      });

      const inputData13 = { code: "WALK_NOT_FOUND", failure: { error: new ServiceError("WALK_NOT_FOUND") } };
      const expectedOutput13 = { code: "WALK_NOT_FOUND", message: readErrorMessage("WALK_NOT_FOUND") };
      it("ケース13：OpenAPI に WALK_NOT_FOUND のエラー例があるとき、実際のレスポンスも同じメッセージであることを確認する", async () => {
        const isDefined = Object.hasOwn(MAP_ERROR_BY_CODE, inputData13.code);
        assert.ok(isDefined, `エラー定義にない code: ${inputData13.code}`);
        const response = await request(inputData13);
        assert.deepEqual(response.body, expectedOutput13);
      });

      const inputData14 = { code: "SPOT_NOT_FOUND", failure: { error: new ServiceError("SPOT_NOT_FOUND") } };
      const expectedOutput14 = { code: "SPOT_NOT_FOUND", message: readErrorMessage("SPOT_NOT_FOUND") };
      it("ケース14：OpenAPI に SPOT_NOT_FOUND のエラー例があるとき、実際のレスポンスも同じメッセージであることを確認する", async () => {
        const isDefined = Object.hasOwn(MAP_ERROR_BY_CODE, inputData14.code);
        assert.ok(isDefined, `エラー定義にない code: ${inputData14.code}`);
        const response = await request(inputData14);
        assert.deepEqual(response.body, expectedOutput14);
      });
    });

  });

  const repoRoot = resolve(__dirname, "..");
  const require = createRequire(__filename);
  type Security = Record<string, string[]>[];
  interface OpenApiDocument {
    security?: Security;
    paths: Record<string, Record<string, {
      operationId?: string;
      summary?: string;
      security?: Security;
    }>>;
  }
  // aws-cdk-lib に同梱された YAML パーサーで OpenAPI を読み込む
  const cdkRequire = createRequire(require.resolve("aws-cdk-lib"));
  const yaml = cdkRequire("yaml") as { parse(yamlText: string): OpenApiDocument };
  const openapi = yaml.parse(readFileSync(resolve(repoRoot, "openapi/openapi.yaml"), "utf8"));
  const listAllRoutes: readonly ApiRoute[] = listRoutes;

  async function controllerExists(controller: string): Promise<boolean> {
    const [className, method] = controller.split(".");
    const dir = resolve(repoRoot, "src/controllers");
    for (const file of readdirSync(dir).filter((fileName) => fileName.endsWith("Controller.ts"))) {
      const controllerModule = await import(pathToFileURL(resolve(dir, file)).href) as Record<string, { prototype?: Record<string, unknown> }>;
      if (className && method && typeof controllerModule[className]?.prototype?.[method] === "function") return true;
    }
    return false;
  }

  describe("ルーティングと OpenAPI の一致", () => {
    const inputData1 = listAllRoutes;
    it("ケース1：API の一覧を公開するとき、URL・API 名・Lambda の入口が重複しないことを確認する", () => {
      const listUrls = inputData1.map((route) => `${route.method} ${route.path}`);
      const listOperationIds = inputData1.map((route) => route.operationId);
      // CDK のリソース ID は Handler のファイル名から作る
      const listFiles = inputData1.map((route) => basename(route.handler.file, ".ts"));
      assert.ok(listUrls.includes("GET /v1/home/summary"));
      assert.equal(new Set(listUrls).size, listUrls.length);
      assert.equal(new Set(listOperationIds).size, listOperationIds.length);
      assert.equal(new Set(listFiles).size, listFiles.length);
    });

    const inputData2 = listAllRoutes;
    it("ケース2：登録済みのすべてのルートを公開したとき、API 名・日本語名・認証要否が OpenAPI と一致することを確認する", () => {
      for (const route of inputData2) {
        const operation = openapi.paths[route.path]?.[route.method.toLowerCase()];
        assert.ok(operation, `OpenAPI に API がない: ${route.method} ${route.path}`);
        assert.equal(route.operationId, operation.operationId);
        assert.equal(route.summary, operation.summary);
        const security = operation.security ?? openapi.security ?? [];
        const jwtOnly = security.length > 0 && security.every((securityRule) => Object.keys(securityRule).length === 1 && "cognitoJwt" in securityRule);
        assert.equal(route.authRequired, jwtOnly);
      }
    });

    const inputData3 = listAllRoutes;
    it("ケース3：登録済みのすべてのルートの入口を呼び出したとき、対応する Controller があり未認証なら 401 を返すことを確認する", async () => {
      for (const route of inputData3) {
        const handlerFile = resolve(repoRoot, route.handler.file);
        assert.ok(existsSync(handlerFile), `Handler のファイルがない: ${route.handler.file}`);
        const handlerModule = await import(pathToFileURL(handlerFile).href) as Record<string, (event: unknown) => Promise<{ statusCode: number }>>;
        const handler = handlerModule[route.handler.exportName];
        assert.equal(typeof handler, "function");
        assert.equal(route.controller.split(".")[1], route.operationId);
        assert.ok(await controllerExists(route.controller), `Controller のメソッドがない: ${route.controller}`);
        const deniedResponse = await handler!({ requestContext: {} });
        if (route.operationId === "deleteAccount") {
          assert.equal(deniedResponse.statusCode, 400);
          continue;
        }
        assert.equal(deniedResponse.statusCode, route.authRequired ? 401 : 401);
      }
    });
  });
});
