import { LIST_TRAVEL_COURSE_MASTERS, SET_COURSE_IDS } from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { CourseId, TravelChallengeStateRecord } from "../../../repositories/models";
import type { TravelChallengeRepository } from "../../../repositories/travelChallengeRepository";
import { buildTravelChallengeView } from "../logic/travelChallengeLogic";
import {
  toSelectTravelChallengeFlowOutput,
  type SelectTravelChallengeFlowInput,
  type SelectTravelChallengeFlowOutput,
} from "../models";

export async function runSelectTravelChallengeFlow(
  input: SelectTravelChallengeFlowInput,
  repository: TravelChallengeRepository,
): Promise<SelectTravelChallengeFlowOutput> {
  // 1. 認証済みのユーザーIDとコースIDを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  if (typeof input.courseId !== "string" || !SET_COURSE_IDS.has(input.courseId as CourseId)) {
    throw new ServiceError("COURSE_NOT_FOUND");
  }
  const userId = input.userId;
  const courseId = input.courseId as CourseId;
  const targetCourse = LIST_TRAVEL_COURSE_MASTERS.find((course) => course.courseId === courseId)!;

  // 2. 本人・パートナー・現在の旅チャレンジ状態を取得する
  const [me, partner] = await Promise.all([
    repository.findUser({ userId }),
    repository.findPartner({ userId }),
  ]);
  const scopeId = me?.pairId ?? userId;
  const listStates = await repository.listTravelStatesByScope({ scopeId });

  // 3. 指定コースを表示中にし、未挑戦なら挑戦中へ切り替える（他コースの挑戦中ステータスは維持）
  const mapStateByCourseId = new Map<CourseId, TravelChallengeStateRecord>();
  for (const state of listStates) {
    mapStateByCourseId.set(state.courseId, { ...state, displayed: false });
  }
  const existingTarget = mapStateByCourseId.get(courseId);
  const nextTargetState: TravelChallengeStateRecord = existingTarget
    ? {
        ...existingTarget,
        displayed: true,
        status: existingTarget.status === "not_started" ? "in_progress" : existingTarget.status,
        startedAt: existingTarget.startedAt ?? input.now,
      }
    : {
        scopeId,
        courseId,
        status: "in_progress",
        displayed: true,
        startedAt: input.now,
        mapDistanceKmByUserId: {},
      };
  mapStateByCourseId.set(courseId, nextTargetState);

  // 4. 更新した状態を保存し、選択したコースの最新進捗を返す
  await repository.saveTravelStatesByScope({
    scopeId,
    listStates: [...mapStateByCourseId.values()],
  });

  return toSelectTravelChallengeFlowOutput(
    buildTravelChallengeView({
      course: targetCourse,
      state: nextTargetState,
      meUserId: userId,
      meColorCode: me?.colorCode,
      partnerUserId: partner?.userId ?? null,
      partnerColorCode: partner?.colorCode,
    }),
  );
}
