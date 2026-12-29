import { round1 } from "./periodDiffLogic";
import type { BuildTravelProgressInput, BuildTravelProgressOutput } from "./models";
import { METERS_PER_KM } from "../../../constants";

/** ホームのミニマップに出す旅チャレンジ概要。実測の散歩距離だけで進捗を求める */
export function buildTravelProgress({ challenge, listMeWalkSessions, listPartnerWalkSessions }: BuildTravelProgressInput): BuildTravelProgressOutput {
  if (!challenge?.displayed) return null;
  const meTotalKm = round1(listMeWalkSessions.reduce((totalMeters, walkSession) => totalMeters + walkSession.distanceM, 0) / METERS_PER_KM);
  const partnerTotalKm = listPartnerWalkSessions
    ? round1(listPartnerWalkSessions.reduce((totalMeters, walkSession) => totalMeters + walkSession.distanceM, 0) / METERS_PER_KM)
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
