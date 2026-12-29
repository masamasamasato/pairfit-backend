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
  {
    method: "GET",
    path: "/v1/pair",
    operationId: "getPair",
    summary: "ペア情報取得",
    controller: "PairController.getPair",
    handler: { file: "src/handlers/getPair.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "DELETE",
    path: "/v1/pair",
    operationId: "deletePair",
    summary: "ペア解除",
    controller: "PairController.deletePair",
    handler: { file: "src/handlers/deletePair.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "POST",
    path: "/v1/pair/invite",
    operationId: "createPairInvite",
    summary: "招待コード発行",
    controller: "PairController.createPairInvite",
    handler: { file: "src/handlers/createPairInvite.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "POST",
    path: "/v1/pair/join",
    operationId: "joinPair",
    summary: "招待コードによるペア連携",
    controller: "PairController.joinPair",
    handler: { file: "src/handlers/joinPair.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "GET",
    path: "/v1/weights",
    operationId: "listWeights",
    summary: "体重記録一覧取得",
    controller: "WeightController.listWeights",
    handler: { file: "src/handlers/listWeights.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "POST",
    path: "/v1/weights",
    operationId: "saveWeight",
    summary: "体重記録保存",
    controller: "WeightController.saveWeight",
    handler: { file: "src/handlers/saveWeight.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "DELETE",
    path: "/v1/weights/{recorded_date}",
    operationId: "deleteWeight",
    summary: "体重記録削除",
    controller: "WeightController.deleteWeight",
    handler: { file: "src/handlers/deleteWeight.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "GET",
    path: "/v1/walks",
    operationId: "listWalks",
    summary: "散歩記録一覧取得",
    controller: "WalkController.listWalks",
    handler: { file: "src/handlers/listWalks.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "POST",
    path: "/v1/walks",
    operationId: "createWalk",
    summary: "散歩記録登録",
    controller: "WalkController.createWalk",
    handler: { file: "src/handlers/createWalk.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "GET",
    path: "/v1/walks/{walk_id}",
    operationId: "getWalk",
    summary: "散歩詳細取得",
    controller: "WalkController.getWalk",
    handler: { file: "src/handlers/getWalk.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "DELETE",
    path: "/v1/walks/{walk_id}",
    operationId: "deleteWalk",
    summary: "散歩記録削除",
    controller: "WalkController.deleteWalk",
    handler: { file: "src/handlers/deleteWalk.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "GET",
    path: "/v1/spots",
    operationId: "listSpots",
    summary: "スポット一覧取得",
    controller: "SpotController.listSpots",
    handler: { file: "src/handlers/listSpots.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "POST",
    path: "/v1/spots",
    operationId: "createSpot",
    summary: "スポット登録",
    controller: "SpotController.createSpot",
    handler: { file: "src/handlers/createSpot.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "PATCH",
    path: "/v1/spots/{spot_id}",
    operationId: "updateSpot",
    summary: "スポット更新",
    controller: "SpotController.updateSpot",
    handler: { file: "src/handlers/updateSpot.ts", exportName: "handler" },
    authRequired: true,
  },
  {
    method: "DELETE",
    path: "/v1/spots/{spot_id}",
    operationId: "deleteSpot",
    summary: "スポット削除",
    controller: "SpotController.deleteSpot",
    handler: { file: "src/handlers/deleteSpot.ts", exportName: "handler" },
    authRequired: true,
  },
] as const satisfies readonly ApiRoute[];
