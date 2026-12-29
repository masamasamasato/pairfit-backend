import {
  COORDINATE_ROUNDING_FACTOR,
  MAX_PROGRESS_RATE,
  PROGRESS_RATE_ROUNDING_FACTOR,
} from "../../../constants";
import { round1 } from "../../home/logic/periodDiffLogic";
import type {
  BuildTravelChallengeViewInput,
  BuildTravelChallengeViewOutput,
  CourseCheckpointMaster,
  TravelProgressOutput,
} from "./models";

function roundCoordinate(value: number): number {
  return Math.round(value * COORDINATE_ROUNDING_FACTOR) / COORDINATE_ROUNDING_FACTOR;
}

function roundProgressRate(ratio: number): number {
  const clamped = Math.min(MAX_PROGRESS_RATE, Math.max(0, ratio));
  return Math.round(clamped * PROGRESS_RATE_ROUNDING_FACTOR) / PROGRESS_RATE_ROUNDING_FACTOR;
}

function interpolatePosition(
  distanceKm: number,
  listCheckpoints: readonly CourseCheckpointMaster[],
): { lat: number; lng: number } {
  const first = listCheckpoints[0]!;
  if (distanceKm <= first.distanceKm || listCheckpoints.length === 1) {
    return { lat: first.lat, lng: first.lng };
  }
  for (let index = 1; index < listCheckpoints.length; index += 1) {
    const prev = listCheckpoints[index - 1]!;
    const next = listCheckpoints[index]!;
    if (distanceKm <= next.distanceKm) {
      const span = next.distanceKm - prev.distanceKm;
      const fraction = span > 0 ? (distanceKm - prev.distanceKm) / span : 0;
      return {
        lat: roundCoordinate(prev.lat + (next.lat - prev.lat) * fraction),
        lng: roundCoordinate(prev.lng + (next.lng - prev.lng) * fraction),
      };
    }
  }
  const last = listCheckpoints[listCheckpoints.length - 1]!;
  return { lat: last.lat, lng: last.lng };
}

/** マスタと保存状態から1コース分の旅チャレンジ表示データを組み立てる */
export function buildTravelChallengeView({
  course,
  state,
  meUserId,
  meColorCode,
  partnerUserId,
  partnerColorCode,
}: BuildTravelChallengeViewInput): BuildTravelChallengeViewOutput {
  const status = state?.status ?? "not_started";
  const displayed = state?.displayed ?? false;
  const startedAt = state?.startedAt ?? null;
  const rawMeTotalKm = status === "not_started" ? 0 : (state?.mapDistanceKmByUserId[meUserId] ?? 0);
  const rawPartnerTotalKm = partnerUserId === null
    ? null
    : (status === "not_started" ? 0 : (state?.mapDistanceKmByUserId[partnerUserId] ?? 0));
  const meTotalKm = round1(rawMeTotalKm);
  const partnerTotalKm = rawPartnerTotalKm === null ? null : round1(rawPartnerTotalKm);

  const me: TravelProgressOutput = {
    userId: meUserId,
    totalDistanceKm: meTotalKm,
    progressRate: roundProgressRate(rawMeTotalKm / course.totalDistanceKm),
    currentPosition: interpolatePosition(rawMeTotalKm, course.listCheckpoints),
  };
  if (meColorCode !== undefined) me.colorCode = meColorCode;

  let partner: TravelProgressOutput | null = null;
  if (partnerUserId !== null && partnerTotalKm !== null) {
    partner = {
      userId: partnerUserId,
      totalDistanceKm: partnerTotalKm,
      progressRate: roundProgressRate((rawPartnerTotalKm ?? 0) / course.totalDistanceKm),
      currentPosition: interpolatePosition(rawPartnerTotalKm ?? 0, course.listCheckpoints),
    };
    if (partnerColorCode !== undefined) partner.colorCode = partnerColorCode;
  }

  const listCheckpoints = course.listCheckpoints.map((checkpoint) => ({
    name: checkpoint.name,
    distanceKm: checkpoint.distanceKm,
    passedByMe: status !== "not_started" && rawMeTotalKm >= checkpoint.distanceKm,
    passedByPartner: status !== "not_started" && rawPartnerTotalKm !== null && rawPartnerTotalKm >= checkpoint.distanceKm,
  }));

  const nextCheckpointMaster = status === "not_started"
    ? course.listCheckpoints[0]
    : course.listCheckpoints.find((checkpoint) => checkpoint.distanceKm > rawMeTotalKm);

  return {
    courseId: course.courseId,
    courseName: course.courseName,
    status,
    displayed,
    startedAt,
    totalDistanceKm: course.totalDistanceKm,
    me,
    partner,
    distanceDiffKm: rawPartnerTotalKm === null ? null : round1(Math.abs(rawMeTotalKm - rawPartnerTotalKm)),
    nextCheckpoint: nextCheckpointMaster
      ? {
          name: nextCheckpointMaster.name,
          remainingKm: round1(Math.max(0, nextCheckpointMaster.distanceKm - rawMeTotalKm)),
        }
      : null,
    listCheckpoints,
  };
}
