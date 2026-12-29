import { LIST_TRAVEL_COURSE_MASTERS } from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { CourseId, TravelChallengeStateRecord } from "../../../repositories/models";
import type { TravelChallengeRepository } from "../../../repositories/travelChallengeRepository";
import { buildTravelChallengeView } from "../logic/travelChallengeLogic";
import {
  toListTravelChallengesFlowOutput,
  type ListTravelChallengesFlowInput,
  type ListTravelChallengesFlowOutput,
} from "../models";

export async function runListTravelChallengesFlow(
  input: ListTravelChallengesFlowInput,
  repository: TravelChallengeRepository,
): Promise<ListTravelChallengesFlowOutput> {
  // 1. 認証済みのユーザーIDがあるかを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  const userId = input.userId;

  // 2. 本人・パートナーのプロフィールと旅チャレンジの保存状態を取得する
  const [me, partner] = await Promise.all([
    repository.findUser({ userId }),
    repository.findPartner({ userId }),
  ]);
  if (!me) throw new ServiceError("PROFILE_NOT_FOUND");
  const scopeId = me?.pairId ?? userId;
  const listStates = await repository.listTravelStatesByScope({ scopeId });

  // 3. コースIDをキーにした Map を作り、全3コースの進捗を組み立てる
  const mapStateByCourseId = new Map<CourseId, TravelChallengeStateRecord>();
  for (const state of listStates) {
    mapStateByCourseId.set(state.courseId, state);
  }
  const listCourses = LIST_TRAVEL_COURSE_MASTERS.map((course) =>
    buildTravelChallengeView({
      course,
      state: mapStateByCourseId.get(course.courseId),
      meUserId: userId,
      meColorCode: me?.colorCode,
      partnerUserId: partner?.userId ?? null,
      partnerColorCode: partner?.colorCode,
    }),
  );

  // 4. 全コースの一覧を返す
  return toListTravelChallengesFlowOutput(listCourses);
}
