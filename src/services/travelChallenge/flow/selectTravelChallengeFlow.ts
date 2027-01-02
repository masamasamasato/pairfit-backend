import { LIST_TRAVEL_COURSE_MASTERS, SET_COURSE_IDS } from "../../../constants";
import { ServiceError } from "../../../errors/errorDefinitions";
import type { CourseId } from "../../../repositories/models";
import type { AccountDeletionRepository } from "../../../repositories/accountDeletionRepository";
import { sharedAccountDeletionRepository } from "../../../repositories/inMemoryAccountDeletionRepository";
import type { TravelChallengeRepository } from "../../../repositories/travelChallengeRepository";
import type { WalkRepository } from "../../../repositories/walkRepository";
import type { WalkingDistanceRepository } from "../../../repositories/walkingDistanceRepository";
import { assertAccountWritable } from "../../account/accountAccess";
import { buildTravelChallengeView } from "../logic/travelChallengeLogic";
import { withComputedTravelDistance } from "./listTravelChallengesFlow";
import {
  toSelectTravelChallengeFlowOutput,
  type SelectTravelChallengeFlowInput,
  type SelectTravelChallengeFlowOutput,
} from "../models";

export async function runSelectTravelChallengeFlow(
  input: SelectTravelChallengeFlowInput,
  repository: TravelChallengeRepository,
  deletionRepository: AccountDeletionRepository = sharedAccountDeletionRepository,
  walkRepository?: WalkRepository,
  walkingDistanceRepository?: WalkingDistanceRepository,
): Promise<SelectTravelChallengeFlowOutput> {
  // 1. 認証済みのユーザーIDとコースIDを検証する
  if (typeof input.userId !== "string" || input.userId.length === 0) {
    throw new ServiceError("UNAUTHORIZED");
  }
  await assertAccountWritable(input.userId, deletionRepository, input.now);
  if (typeof input.courseId !== "string" || !SET_COURSE_IDS.has(input.courseId as CourseId)) {
    throw new ServiceError("COURSE_NOT_FOUND");
  }
  const userId = input.userId;
  const courseId = input.courseId as CourseId;
  const targetCourse = LIST_TRAVEL_COURSE_MASTERS.find((course) => course.courseId === courseId)!;

  // 2. 本人・パートナーのプロフィールを取得し、スコープを確定する
  const [me, partner] = await Promise.all([
    repository.findUser({ userId }),
    repository.findPartner({ userId }),
  ]);
  if (!me) throw new ServiceError("PROFILE_NOT_FOUND");
  const scopeId = me?.pairId ?? userId;

  // 3. 指定コースの表示切替と未挑戦からの開始を原子的に実行する（他コースの挑戦中ステータスは維持）
  const activatedState = await repository.activateTravelChallenge({
    scopeId,
    courseId,
    now: input.now,
  });

  // 4. 選択したコースの最新進捗を返す
  const listMeWalkSessions = walkRepository ? await walkRepository.listWalkSessions({ userId }) : [];
  const listMeWalkingDistances = walkingDistanceRepository
    ? await walkingDistanceRepository.listWalkingDistances({ userId })
    : [];
  const listPartnerWalkSessions = partner && walkRepository
    ? await walkRepository.listWalkSessions({ userId: partner.userId })
    : null;
  const listPartnerWalkingDistances = partner && walkingDistanceRepository
    ? await walkingDistanceRepository.listWalkingDistances({ userId: partner.userId })
    : null;
  return toSelectTravelChallengeFlowOutput(
    buildTravelChallengeView({
      course: targetCourse,
      state: walkRepository && walkingDistanceRepository
        ? withComputedTravelDistance({
            state: activatedState,
            meUserId: userId,
            partnerUserId: partner?.userId ?? null,
            listMeWalkSessions,
            listPartnerWalkSessions,
            listMeWalkingDistances,
            listPartnerWalkingDistances,
          })
        : activatedState,
      meUserId: userId,
      meColorCode: me?.colorCode,
      partnerUserId: partner?.userId ?? null,
      partnerColorCode: partner?.colorCode,
    }),
  );
}
