// GET /v1/home/summary の HTTP 入口と出口。
// 認証済み userId の抽出、入力チェック、Service 呼び出し、JSON レスポンスの返却だけを行う。
// ビジネスロジックは書かない。Repository は直接呼ばない。
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import type { components, operations } from "../generated/api-types";
import { UserNotFoundError } from "../services/home/flow/getHomeSummaryFlow";
import type { HomeSummaryService } from "../services/home/homeSummaryService";
import type { Period } from "../services/home/logic/periodDiffLogic";

type HomeSummary = components["schemas"]["HomeSummary"];
type ErrorBody = components["schemas"]["Error"];
type Query = NonNullable<operations["getHomeSummary"]["parameters"]["query"]>;

const PERIODS: readonly Period[] = ["week", "month", "start"];

function isPeriod(value: string): value is Period {
  return (PERIODS as readonly string[]).includes(value);
}

type AuthorizedEvent = APIGatewayProxyEventV2 & {
  requestContext: APIGatewayProxyEventV2["requestContext"] & {
    authorizer?: { jwt?: { claims?: Record<string, unknown> } };
  };
};

/** Cognito JWT オーソライザーが渡すクレームからユーザー ID（sub）を取り出す */
export function extractUserId(event: APIGatewayProxyEventV2): string | null {
  const claims = (event as AuthorizedEvent).requestContext?.authorizer?.jwt?.claims;
  const sub = claims?.sub;
  return typeof sub === "string" && sub.length > 0 ? sub : null;
}

function json(statusCode: number, body: HomeSummary | ErrorBody): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

export class HomeSummaryController {
  constructor(private readonly service: HomeSummaryService) {}

  async getHomeSummary(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
    const userId = extractUserId(event);
    if (!userId) {
      return json(401, { code: "UNAUTHORIZED", message: "ログインが必要です。" });
    }

    const query: Query = event.queryStringParameters ?? {};
    const period = query.period ?? "week";
    if (!isPeriod(period)) {
      return json(400, {
        code: "BAD_REQUEST",
        message: "period は week、month、start のいずれかを指定してください。",
      });
    }

    try {
      const summary = await this.service.getHomeSummary(userId, period);
      return json(200, summary);
    } catch (error) {
      if (error instanceof UserNotFoundError) {
        return json(404, { code: "USER_NOT_FOUND", message: "ユーザーが見つかりません。" });
      }
      throw error;
    }
  }
}
