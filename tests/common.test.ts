import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { resolve, basename } from "node:path";
import { describe, it } from "node:test";
import { MAP_ERROR_BY_CODE, ServiceError, type ErrorCode } from "../src/errors/errorDefinitions";
import { request } from "./helpers/home";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { listRoutes, type ApiRoute } from "../src/routes";

describe("共通仕様", () => {
  const mapErrorsByCode: Record<ErrorCode, { status: number; message: string }> = {
    INVALID_REQUEST: { status: 400, message: "入力内容を確認してください。" },
    INVALID_PERIOD: { status: 400, message: "period は week、month、start のいずれかを指定してください。" },
    UNAUTHORIZED: { status: 401, message: "認証情報がありません。再度ログインしてください。" },
    PROFILE_NOT_FOUND: { status: 404, message: "プロフィールがまだ登録されていません。" },
    NOT_FOUND: { status: 404, message: "対象のデータが見つかりません。" },
    CONFLICT: { status: 409, message: "すでに登録されているデータと競合しています。" },
    INTERNAL_SERVER_ERROR: { status: 500, message: "サーバーでエラーが発生しました。時間をおいて再度お試しください。" },
    PAIR_NOT_FOUND: { status: 404, message: "ペア連携がありません。" },
    ALREADY_PAIRED: { status: 400, message: "すでにパートナーと連携しています。" },
    INVALID_INVITE_CODE: { status: 400, message: "招待コードが正しくないか、有効期限が切れています。" },
    INVITE_CODE_NOT_FOUND: { status: 404, message: "招待コードが見つかりません。" },
    INVALID_WEIGHT: { status: 400, message: "体重は 0.1kg 単位で入力してください。" },
    WEIGHT_LOG_NOT_FOUND: { status: 404, message: "指定した日の体重記録が見つかりません。" },
    WALK_NOT_FOUND: { status: 404, message: "散歩記録が見つかりません。" },
    SPOT_NOT_FOUND: { status: 404, message: "スポットが見つかりません。" },
    UNSUPPORTED_CONTENT_TYPE: { status: 400, message: "対応していないファイル形式です。" },
    COURSE_NOT_FOUND: { status: 404, message: "指定したコースが見つかりません。" },
  };

  describe("エラーレスポンス", () => {
    for (const code of Object.keys(mapErrorsByCode) as ErrorCode[]) {
      const { status, message } = mapErrorsByCode[code];
      it(`${code} が発生したとき、${status} と「${message}」を返すことを確認する`, async () => {
        const response = await request((fixture) => { fixture.failure = { error: new ServiceError(code) }; });
        assert.equal(response.status, status);
        assert.equal(response.contentType, "application/json");
        assert.deepEqual(response.body, { code, message });
      });
    }

    it("エラーの種類を一覧にしたとき、定義済みの 17 種類だけであることを確認する", () => {
      assert.deepEqual(Object.keys(MAP_ERROR_BY_CODE).sort(), Object.keys(mapErrorsByCode).sort());
      assert.equal(Object.keys(mapErrorsByCode).length, 17);
    });

    const listUnexpectedErrors: [string, unknown][] = [
      ["データベースの障害", new Error("内部のデータベース接続エラー")],
      ["文字列の例外", "内部のデータベース接続エラー"],
      ["null の例外", null],
      ["エラーコードを持つだけのオブジェクト", { code: "PROFILE_NOT_FOUND", message: "内部のデータベース接続エラー" }],
      ["定義済みエラーと同じ名前の通常の例外", Object.assign(new Error("内部のデータベース接続エラー"), { name: "ServiceError", code: "PROFILE_NOT_FOUND" })],
    ];
    for (const [name, error] of listUnexpectedErrors) {
      // 仕様確認中：OpenAPI のホーム集計に 500 の定義がない
      it(`${name}が発生したとき、500 を返し内部の詳細はログにだけ出すことを確認する`, async (testContext) => {
        const errorLog = testContext.mock.method(console, "error", () => {});
        const response = await request((fixture) => { fixture.failure = { error }; });
        assert.equal(response.status, 500);
        assert.equal(response.contentType, "application/json");
        assert.deepEqual(response.body, {
          code: "INTERNAL_SERVER_ERROR",
          message: "サーバーでエラーが発生しました。時間をおいて再度お試しください。",
        });
        assert.equal(errorLog.mock.callCount(), 1);
        assert.equal(errorLog.mock.calls[0]?.arguments[1], error);
      });
    }

    describe("OpenAPI との一致", () => {
      const yaml = readFileSync(resolve(__dirname, "../openapi/openapi.yaml"), "utf8");
      const listErrorExamples = [...yaml.matchAll(/^\s*code:\s*["']?([A-Z][A-Z0-9_]*)["']?\s*\r?\n\s*message:\s*(.+?)\s*$/gm)];

      it("OpenAPI のエラー例を読み込んだとき、13 件すべてを取得できることを確認する", () => {
        assert.equal(listErrorExamples.length, 13);
      });
      for (const example of listErrorExamples) {
        const code = example[1] as ErrorCode;
        const message = example[2]!.replace(/^["']|["']$/g, "");
        it(`OpenAPI に ${code} のエラー例があるとき、実際のレスポンスも同じメッセージであることを確認する`, async () => {
          const isDefined = Object.hasOwn(MAP_ERROR_BY_CODE, code);
          assert.ok(isDefined, `エラー定義にない code: ${code}`);
          const response = await request((fixture) => { fixture.failure = { error: new ServiceError(code) }; });
          assert.deepEqual(response.body, { code, message });
        });
      }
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
    it("API の一覧を公開するとき、ホーム集計取得が含まれ、URL・API 名・Lambda の入口が重複しないことを確認する", () => {
      const listUrls = listAllRoutes.map((route) => `${route.method} ${route.path}`);
      const listOperationIds = listAllRoutes.map((route) => route.operationId);
      // CDK のリソース ID は Handler のファイル名から作る
      const listFiles = listAllRoutes.map((route) => basename(route.handler.file, ".ts"));
      assert.ok(listUrls.includes("GET /v1/home/summary"));
      assert.equal(new Set(listUrls).size, listUrls.length);
      assert.equal(new Set(listOperationIds).size, listOperationIds.length);
      assert.equal(new Set(listFiles).size, listFiles.length);
    });

    for (const route of listAllRoutes) {
      it(`${route.method} ${route.path} を公開したとき、API 名・日本語名・認証要否が OpenAPI と一致することを確認する`, () => {
        const operation = openapi.paths[route.path]?.[route.method.toLowerCase()];
        assert.ok(operation, `OpenAPI に API がない: ${route.method} ${route.path}`);
        assert.equal(route.operationId, operation.operationId);
        assert.equal(route.summary, operation.summary);
        const security = operation.security ?? openapi.security ?? [];
        assert.equal(route.authRequired, security.length > 0 && security.every((securityRule) => Object.keys(securityRule).length > 0));
      });

      it(`${route.method} ${route.path} の入口を呼び出したとき、対応する Controller があり認証の有無に応じて応答することを確認する`, async () => {
        const handlerFile = resolve(repoRoot, route.handler.file);
        assert.ok(existsSync(handlerFile), `Handler のファイルがない: ${route.handler.file}`);
        const handlerModule = await import(pathToFileURL(handlerFile).href) as Record<string, (event: unknown) => Promise<{ statusCode: number }>>;
        const handler = handlerModule[route.handler.exportName];
        assert.equal(typeof handler, "function");
        assert.equal(route.controller.split(".")[1], route.operationId);
        assert.ok(await controllerExists(route.controller), `Controller のメソッドがない: ${route.controller}`);
        const successResponse = await handler!({ requestContext: { authorizer: { jwt: { claims: { sub: "usr_me" } } } } });
        assert.equal(successResponse.statusCode, 200);
        const deniedResponse = await handler!({ requestContext: {} });
        assert.equal(deniedResponse.statusCode, route.authRequired ? 401 : 200);
      });
    }
  });
});
