// GET /v1/home/summary の HTTP 入口と出口。
// リクエストからの値の取り出し、Service 呼び出し、HTTP レスポンスへの変換だけを行う。
// ビジネスロジックは書かない。Repository は直接呼ばない。
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import type { HomeSummaryService } from "../services/home/homeSummaryService";
import { toErrorResponse } from "./errorResponse";
import type {
  GetHomeSummaryControllerInput,
  GetHomeSummaryControllerOutput,
  MapHomeMemberInput,
  MapHomeMemberOutput,
  MapHomeSummaryInput,
  MapHomeSummaryOutput,
} from "./models";

type AuthorizedEvent = APIGatewayProxyEventV2 & {
  requestContext: APIGatewayProxyEventV2["requestContext"] & {
    authorizer?: { jwt?: { claims?: Record<string, unknown> } };
  };
};

export class HomeSummaryController {
  constructor(private readonly service: HomeSummaryService) {}

  async getHomeSummary(
    input: GetHomeSummaryControllerInput,
  ): Promise<GetHomeSummaryControllerOutput> {
    try {
      const claims = (input as AuthorizedEvent).requestContext?.authorizer?.jwt?.claims;
      const summary = await this.service.getHomeSummary({
        userId: claims?.sub,
        period: input.queryStringParameters?.period,
      });
      return {
        statusCode: 200,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(mapHomeSummary({ summary })),
      };
    } catch (error) {
      return toErrorResponse({ error });
    }
  }
}

/** Service の出力を OpenAPI のレスポンス形式に変換する。生体重・BMI は含めない */
function mapHomeSummary(input: MapHomeSummaryInput): MapHomeSummaryOutput {
  const s = input.summary;
  const response: MapHomeSummaryOutput = {
    period: s.period,
    period_start_date: s.periodStartDate,
    period_end_date: s.periodEndDate,
    me: mapHomeMember({ member: s.me }),
    partner: s.partner ? mapHomeMember({ member: s.partner }) : null,
    lead: {},
    weight_series: s.weightSeries.map((p) => ({
      date: p.date,
      me_change_kg: p.meChangeKg,
      partner_change_kg: p.partnerChangeKg,
    })),
    distance_series: s.distanceSeries.map((p) => ({
      date: p.date,
      me_distance_km: p.meDistanceKm,
      partner_distance_km: p.partnerDistanceKm,
    })),
    travel_challenge: s.travelChallenge
      ? {
          course_id: s.travelChallenge.courseId,
          course_name: s.travelChallenge.courseName,
          displayed: s.travelChallenge.displayed,
          total_distance_km: s.travelChallenge.totalDistanceKm,
          me_total_distance_km: s.travelChallenge.meTotalDistanceKm,
          partner_total_distance_km: s.travelChallenge.partnerTotalDistanceKm,
          distance_diff_km: s.travelChallenge.distanceDiffKm,
          next_checkpoint: s.travelChallenge.nextCheckpoint
            ? {
                name: s.travelChallenge.nextCheckpoint.name,
                remaining_km: s.travelChallenge.nextCheckpoint.remainingKm,
              }
            : null,
        }
      : null,
  };
  if (s.lead.weight) {
    response.lead.weight = { leader: s.lead.weight.leader, diff_kg: s.lead.weight.diffKg };
  }
  if (s.lead.distance) {
    response.lead.distance = { leader: s.lead.distance.leader, diff_km: s.lead.distance.diffKm };
  }
  return response;
}

function mapHomeMember(input: MapHomeMemberInput): MapHomeMemberOutput {
  const m = input.member;
  const member: MapHomeMemberOutput = {
    user_id: m.userId,
    body_stage: m.bodyStage,
    weight_change_kg: m.weightChangeKg,
    distance_km: m.distanceKm,
  };
  if (m.name !== undefined) member.name = m.name;
  if (m.gender !== undefined) member.gender = m.gender;
  if (m.colorCode !== undefined) member.color_code = m.colorCode;
  return member;
}
