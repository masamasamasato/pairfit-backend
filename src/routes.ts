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
  {
    method: "GET",
    path: "/v1/me",
    operationId: "getMe",
    summary: "プロフィール取得",
    controller: "MeController.getMe",
    handler: { file: "src/handlers/getMe.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "PUT",
    path: "/v1/me",
    operationId: "updateMe",
    summary: "プロフィール更新",
    controller: "MeController.updateMe",
    handler: { file: "src/handlers/updateMe.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "DELETE",
    path: "/v1/me/data",
    operationId: "resetMyData",
    summary: "記録リセット",
    controller: "MeController.resetMyData",
    handler: { file: "src/handlers/resetMyData.ts", exportName: "handler" },
    authRequired: true,
  },
] as const satisfies readonly ApiRoute[];
