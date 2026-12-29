import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, resolve } from "node:path";
import { describe, it } from "node:test";
import ts from "typescript";
import { routes, type ApiRoute } from "../src/routes";

const root = resolve(__dirname, "..");
const require = createRequire(__filename);

type Security = Record<string, string[]>[];
interface OpenApiOperation {
  operationId?: string;
  summary?: string;
  security?: Security;
}
interface OpenApiDocument {
  security?: Security;
  paths: Record<string, Record<string, OpenApiOperation>>;
}

// aws-cdk-lib に同梱された YAML パーサーで OpenAPI を読み込む
const cdkRequire = createRequire(require.resolve("aws-cdk-lib"));
const yaml = cdkRequire("yaml") as { parse(text: string): OpenApiDocument };
const openapi = yaml.parse(readFileSync(resolve(root, "openapi/openapi.yaml"), "utf8"));
const allRoutes: readonly ApiRoute[] = routes;

interface ControllerInfo {
  file: string;
  name: string;
}

const controllerDir = resolve(root, "src/controllers");

function controllerFiles(): string[] {
  return readdirSync(controllerDir)
    .filter((file) => file.endsWith(".ts"))
    .map((file) => resolve(controllerDir, file));
}

function findController(route: ApiRoute): ControllerInfo | undefined {
  for (const file of controllerFiles()) {
    const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
    let found: ControllerInfo | undefined;
    source.forEachChild((node) => {
      if (!ts.isClassDeclaration(node) || !node.name || !node.name.text.endsWith("Controller")) return;
      for (const member of node.members) {
        if (
          ts.isMethodDeclaration(member) &&
          (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name)) &&
          `${node.name.text}.${member.name.text}` === route.controller
        ) {
          found = { file, name: node.name.text };
        }
      }
    });
    if (found) return found;
  }
  return undefined;
}

describe("ルーティング", () => {
  it("ルートが空でなく、URL・operationId・Handler ファイルが重複しない", () => {
    assert.ok(allRoutes.length > 0);
    const urls = allRoutes.map((route) => `${route.method} ${route.path}`);
    const ids = allRoutes.map((route) => route.operationId);
    // CDK のリソース ID は Handler のファイル名から作る
    const files = allRoutes.map((route) => basename(route.handler.file, ".ts"));
    assert.equal(new Set(urls).size, urls.length);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(new Set(files).size, files.length);
  });

  for (const route of allRoutes) {
    it(`${route.method} ${String(route.path)} は OpenAPI の定義と一致する`, () => {
      const pathItem = openapi.paths[String(route.path)];
      assert.ok(pathItem, `OpenAPI にパスがない: ${String(route.path)}`);
      const operation = pathItem[route.method.toLowerCase()];
      assert.ok(operation, `OpenAPI にメソッドがない: ${route.method} ${String(route.path)}`);
      assert.equal(route.operationId, operation.operationId);
      assert.equal(route.summary, operation.summary);

      const security = operation.security ?? openapi.security ?? [];
      const authRequired = security.length > 0 && security.every((item) => Object.keys(item).length > 0);
      assert.equal(route.authRequired, authRequired);
    });

    it(`${route.operationId} の Handler と Controller メソッドが実在する`, () => {
      const handlerFile = resolve(root, route.handler.file);
      assert.ok(existsSync(handlerFile), `Handler のファイルがない: ${route.handler.file}`);
      const handlerModule = require(handlerFile) as Record<string, unknown>;
      assert.equal(
        typeof handlerModule[route.handler.exportName],
        "function",
        `Handler のエクスポートがない: ${route.handler.file} の ${route.handler.exportName}`,
      );

      assert.equal(route.controller.split(".")[1], route.operationId);
      const controller = findController(route);
      assert.ok(controller, `Controller のメソッドがない: ${route.controller}`);

      const source = ts.createSourceFile(
        handlerFile,
        readFileSync(handlerFile, "utf8"),
        ts.ScriptTarget.Latest,
        true,
      );
      const importsController = source.statements.some((statement) => {
        if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) return false;
        const target = resolve(handlerFile, "..", statement.moduleSpecifier.text);
        if (target !== controller.file && `${target}.ts` !== controller.file) return false;
        const bindings = statement.importClause?.namedBindings;
        return (
          bindings !== undefined &&
          ts.isNamedImports(bindings) &&
          bindings.elements.some((element) => element.name.text === controller.name)
        );
      });
      assert.ok(importsController, `${route.handler.file} が ${controller.name} を読み込んでいない`);

      // 公開している Handler 関数の中で、対応する Controller メソッドを呼び出しているか
      let called = false;
      const visitCalls = (node: ts.Node): void => {
        if (
          ts.isCallExpression(node) &&
          ts.isPropertyAccessExpression(node.expression) &&
          node.expression.name.text === route.operationId
        ) {
          called = true;
        }
        ts.forEachChild(node, visitCalls);
      };
      for (const statement of source.statements) {
        if (ts.isVariableStatement(statement)) {
          for (const declaration of statement.declarationList.declarations) {
            if (ts.isIdentifier(declaration.name) && declaration.name.text === route.handler.exportName) {
              visitCalls(declaration);
            }
          }
        } else if (ts.isFunctionDeclaration(statement) && statement.name?.text === route.handler.exportName) {
          visitCalls(statement);
        }
      }
      assert.ok(called, `${route.handler.file} の ${route.handler.exportName} が ${route.controller} を呼び出していない`);
    });
  }
});
