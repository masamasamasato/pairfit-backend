import { round1 } from "./periodDiffLogic";
import type { BuildTravelProgressInput, BuildTravelProgressOutput } from "./models";
import { calcTravelChallengeDistanceKm } from "../../travelChallenge/logic/travelDistanceLogic";

/** ホームのミニマップに出す旅チャレンジ概要。開始日以降の日ごとに散歩と歩行距離の大きい方を合計する */
export function buildTravelProgress({
  challenge,
  listMeWalkSessions,
  listPartnerWalkSessions,
  listMeWalkingDistances = [],
  listPartnerWalkingDistances = null,
}: BuildTravelProgressInput): BuildTravelProgressOutput {
  if (!challenge?.displayed) return null;
  const startedAt = challenge.startedAt ?? "1970-01-01T00:00:00.000Z";
  const meTotalKm = round1(calcTravelChallengeDistanceKm({
    startedAt,
    listWalkSessions: listMeWalkSessions,
    listWalkingDistances: listMeWalkingDistances,
  }));
  const partnerTotalKm = listPartnerWalkSessions
    ? round1(calcTravelChallengeDistanceKm({
        startedAt,
        listWalkSessions: listPartnerWalkSessions,
        listWalkingDistances: listPartnerWalkingDistances ?? [],
      }))
    : null;
  const nextCheckpoint = [...challenge.checkpoints]
    .sort((earlierPoint, laterPoint) => earlierPoint.distanceKm - laterPoint.distanceKm)
    .find((checkpoint) => checkpoint.distanceKm > meTotalKm);
  return {
    courseId: challenge.courseId,
    courseName: challenge.courseName,
    displayed: challenge.displayed,
    totalDistanceKm: challenge.totalDistanceKm,
    meTotalDistanceKm: meTotalKm,
    partnerTotalDistanceKm: partnerTotalKm,
    distanceDiffKm: partnerTotalKm == null ? null : round1(Math.abs(meTotalKm - partnerTotalKm)),
    nextCheckpoint: nextCheckpoint
      ? { name: nextCheckpoint.name, remainingKm: round1(nextCheckpoint.distanceKm - meTotalKm) }
      : null,
  };
}
