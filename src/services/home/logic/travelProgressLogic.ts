import { round1 } from "./periodDiffLogic";
import type { BuildHomeTravelChallengeInput, BuildHomeTravelChallengeOutput } from "./models";

/** ホームのミニマップに出す旅チャレンジ概要。実測の散歩距離だけで進捗を求める */
export function buildHomeTravelChallenge({ challenge, listMeWalkSessions, listPartnerWalkSessions }: BuildHomeTravelChallengeInput): BuildHomeTravelChallengeOutput {
  if (!challenge?.displayed) return null;
  const meTotal = round1(listMeWalkSessions.reduce((sum, w) => sum + w.distanceM, 0) / 1000);
  const partnerTotal = listPartnerWalkSessions
    ? round1(listPartnerWalkSessions.reduce((sum, w) => sum + w.distanceM, 0) / 1000)
    : null;
  const next = [...challenge.checkpoints]
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .find((c) => c.distanceKm > meTotal);
  return {
    courseId: challenge.courseId,
    courseName: challenge.courseName,
    displayed: challenge.displayed,
    totalDistanceKm: challenge.totalDistanceKm,
    meTotalDistanceKm: meTotal,
    partnerTotalDistanceKm: partnerTotal,
    distanceDiffKm: partnerTotal == null ? null : round1(Math.abs(meTotal - partnerTotal)),
    nextCheckpoint: next
      ? { name: next.name, remainingKm: round1(next.distanceKm - meTotal) }
      : null,
  };
}
