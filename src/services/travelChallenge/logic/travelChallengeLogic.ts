import {
  COORDINATE_ROUNDING_FACTOR,
  MAX_PROGRESS_RATE,
  PROGRESS_RATE_ROUNDING_FACTOR,
} from "../../../constants";
import { round1 } from "../../home/logic/periodDiffLogic";
import type {
  BuildCourseViewInput,
  BuildCourseViewOutput,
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
}: BuildCourseViewInput): BuildCourseViewOutput {
  const status = state?.status ?? "not_started";
  const displayed = state?.displayed ?? false;
  const startedAt = state?.startedAt ?? null;
  const meTotalKm = status === "not_started" ? 0 : round1(state?.mapDistanceKmByUserId[meUserId] ?? 0);
  const partnerTotalKm = partnerUserId === null
    ? null
    : (status === "not_started" ? 0 : round1(state?.mapDistanceKmByUserId[partnerUserId] ?? 0));

  const me: TravelProgressOutput = {
    userId: meUserId,
    totalDistanceKm: meTotalKm,
    progressRate: roundProgressRate(meTotalKm / course.totalDistanceKm),
    currentPosition: interpolatePosition(meTotalKm, course.listCheckpoints),
  };
  if (meColorCode !== undefined) me.colorCode = meColorCode;

  let partner: TravelProgressOutput | null = null;
  if (partnerUserId !== null && partnerTotalKm !== null) {
    partner = {
      userId: partnerUserId,
      totalDistanceKm: partnerTotalKm,
      progressRate: roundProgressRate(partnerTotalKm / course.totalDistanceKm),
      currentPosition: interpolatePosition(partnerTotalKm, course.listCheckpoints),
    };
    if (partnerColorCode !== undefined) partner.colorCode = partnerColorCode;
  }

  const listCheckpoints = course.listCheckpoints.map((checkpoint) => ({
    name: checkpoint.name,
    distanceKm: checkpoint.distanceKm,
    passedByMe: status !== "not_started" && meTotalKm >= checkpoint.distanceKm,
    passedByPartner: status !== "not_started" && partnerTotalKm !== null && partnerTotalKm >= checkpoint.distanceKm,
  }));

  const nextCheckpointMaster = status === "not_started"
    ? course.listCheckpoints[0]
    : course.listCheckpoints.find((checkpoint) => checkpoint.distanceKm > meTotalKm);

  return {
    courseId: course.courseId,
    courseName: course.courseName,
    status,
    displayed,
    startedAt,
    totalDistanceKm: course.totalDistanceKm,
    me,
    partner,
    distanceDiffKm: partnerTotalKm === null ? null : round1(Math.abs(meTotalKm - partnerTotalKm)),
    nextCheckpoint: nextCheckpointMaster
      ? {
          name: nextCheckpointMaster.name,
          remainingKm: round1(Math.max(0, nextCheckpointMaster.distanceKm - meTotalKm)),
        }
      : null,
    listCheckpoints,
  };
}
