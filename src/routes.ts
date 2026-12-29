// 実装済み API の URL と Controller メソッドの対応一覧。
// CDK はこの一覧をもとに、API ごとに Lambda とルートを作成する。
import type { operations, paths } from "./generated/api-types";

export type RouteMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ApiRoute {
  readonly method: RouteMethod;
  readonly path: keyof paths;
  readonly operationId: keyof operations;
  readonly summary: string;
  readonly controller: `${string}.${keyof operations & string}`;
  readonly handler: {
    /** リポジトリのルートからの相対パス */
    readonly file: `src/handlers/${string}.ts`;
    readonly exportName: string;
  };
  readonly authRequired: boolean;
}

export const routes = [
  {
    method: "GET",
    path: "/v1/home/summary",
    operationId: "getHomeSummary",
    summary: "ホーム集計取得",
    controller: "HomeSummaryController.getHomeSummary",
    handler: { file: "src/handlers/homeSummary.ts", exportName: "handler" },
    authRequired: true,
  },
] as const satisfies readonly ApiRoute[];
