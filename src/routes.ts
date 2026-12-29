// 実装済み API の一覧。CDK はこの一覧から API ごとに Lambda とルートを作成する。
import type { operations, paths } from "./generated/api-types";

export interface ApiRoute {
  readonly method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  readonly path: keyof paths;
  readonly operationId: keyof operations;
  readonly summary: string;
  readonly controller: `${string}.${keyof operations & string}`;
  readonly handler: {
    readonly file: `src/handlers/${string}.ts`;
    readonly exportName: string;
  };
  readonly authRequired: boolean;
}

export const listRoutes = [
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
