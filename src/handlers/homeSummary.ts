// GET /v1/home/summary の最小サンプルハンドラ。
// レスポンスの型は openapi/openapi.yaml から生成した src/generated/api-types.ts を使う。
// 仕様が変わって型が合わなくなると npm run typecheck が失敗する。
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import type { components, operations } from "../generated/api-types";

type HomeSummary = components["schemas"]["HomeSummary"];
type Period = components["parameters"]["Period"];
type Query = NonNullable<operations["getHomeSummary"]["parameters"]["query"]>;
type ErrorBody = components["schemas"]["Error"];

const PERIODS: readonly Period[] = ["week", "month", "start"];

function isPeriod(value: string): value is Period {
  return (PERIODS as readonly string[]).includes(value);
}

function json(statusCode: number, body: HomeSummary | ErrorBody): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

// 本実装までは固定のダミーデータを返す（pairfit-swagger のモックと同じ内容）。
function sampleSummary(period: Period): HomeSummary {
  return {
    period,
    me: { user_id: "user-me", name: "みき", body_stage: 4, weight_change_kg: -1.2, distance_km: 12.4 },
    partner: { user_id: "user-partner", name: "そうた", body_stage: 5, weight_change_kg: -0.6, distance_km: 9.8 },
    lead: {
      weight: { leader: "me", diff_kg: 0.6 },
      distance: { leader: "me", diff_km: 2.6 },
    },
    weight_series: [{ date: "2026-12-22", me_change_kg: 0, partner_change_kg: 0 }],
    distance_series: [{ date: "2026-12-22", me_distance_km: 2.1, partner_distance_km: 1.5 }],
    travel_challenge: null,
  };
}

export const handler = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> => {
  const query: Query = event.queryStringParameters ?? {};
  const period = query.period ?? "week";
  if (!isPeriod(period)) {
    return json(400, {
      code: "BAD_REQUEST",
      message: "period は week、month、start のいずれかを指定してください。",
    });
  }
  return json(200, sampleSummary(period));
};
