import { LIST_TRAVEL_COURSE_MASTERS } from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { CourseId, TravelChallengeStateRecord, WalkSessionRecord, WalkingDistanceRecord } from "../../../repositories/models";
import type { TravelChallengeRepository } from "../../../repositories/travelChallengeRepository";
import type { WalkRepository } from "../../../repositories/walkRepository";
import type { WalkingDistanceRepository } from "../../../repositories/walkingDistanceRepository";
import { buildTravelChallengeView } from "../logic/travelChallengeLogic";
import { calcTravelChallengeDistanceKm } from "../logic/travelDistanceLogic";
import {
  toListTravelChallengesFlowOutput,
  type ListTravelChallengesFlowInput,
  type ListTravelChallengesFlowOutput,
} from "../models";

export function withComputedTravelDistance({
  state,
  meUserId,
  partnerUserId,
  listMeWalkSessions,
  listPartnerWalkSessions,
  listMeWalkingDistances,
  listPartnerWalkingDistances,
}: {
  state: TravelChallengeStateRecord | undefined;
  meUserId: string;
  partnerUserId: string | null;
  listMeWalkSessions: WalkSessionRecord[];
  listPartnerWalkSessions: WalkSessionRecord[] | null;
  listMeWalkingDistances: WalkingDistanceRecord[];
  listPartnerWalkingDistances: WalkingDistanceRecord[] | null;
}): TravelChallengeStateRecord | undefined {
  if (!state || state.status === "not_started") return state;
  const startedAt = state.startedAt;
  if (!startedAt) return state;
  const mapDistanceKmByUserId = { ...state.mapDistanceKmByUserId };
  mapDistanceKmByUserId[meUserId] = calcTravelChallengeDistanceKm({
    startedAt,
    listWalkSessions: listMeWalkSessions,
    listWalkingDistances: listMeWalkingDistances,
  });
  if (partnerUserId) {
    mapDistanceKmByUserId[partnerUserId] = calcTravelChallengeDistanceKm({
      startedAt,
      listWalkSessions: listPartnerWalkSessions ?? [],
      listWalkingDistances: listPartnerWalkingDistances ?? [],
    });
  }
  return { ...state, mapDistanceKmByUserId };
}

export async function runListTravelChallengesFlow(
  input: ListTravelChallengesFlowInput,
  repository: TravelChallengeRepository,
  walkRepository: WalkRepository,
  walkingDistanceRepository: WalkingDistanceRepository,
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
  const [listStates, listMeWalkSessions, listMeWalkingDistances] = await Promise.all([
    repository.listTravelStatesByScope({ scopeId }),
    walkRepository.listWalkSessions({ userId }),
    walkingDistanceRepository.listWalkingDistances({ userId }),
  ]);
  const listPartnerWalkSessions = partner ? await walkRepository.listWalkSessions({ userId: partner.userId }) : null;
  const listPartnerWalkingDistances = partner
    ? await walkingDistanceRepository.listWalkingDistances({ userId: partner.userId })
    : null;

  // 3. コースIDをキーにした Map を作り、全3コースの進捗を組み立てる
  const mapStateByCourseId = new Map<CourseId, TravelChallengeStateRecord>();
  for (const state of listStates) {
    mapStateByCourseId.set(state.courseId, state);
  }
  const listCourses = LIST_TRAVEL_COURSE_MASTERS.map((course) =>
    buildTravelChallengeView({
      course,
      state: withComputedTravelDistance({
        state: mapStateByCourseId.get(course.courseId),
        meUserId: userId,
        partnerUserId: partner?.userId ?? null,
        listMeWalkSessions,
        listPartnerWalkSessions,
        listMeWalkingDistances,
        listPartnerWalkingDistances,
      }),
      meUserId: userId,
      meColorCode: me?.colorCode,
      partnerUserId: partner?.userId ?? null,
      partnerColorCode: partner?.colorCode,
    }),
  );

  // 4. 全コースの一覧を返す
  return toListTravelChallengesFlowOutput(listCourses);
}
