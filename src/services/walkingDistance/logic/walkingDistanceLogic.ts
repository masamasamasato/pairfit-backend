import {
  MAX_WALKING_DISTANCE_KM,
  MILLISECONDS_PER_DAY,
  MIN_WALKING_DISTANCE_KM,
  WALKING_DISTANCE_MAX_PAST_DAYS,
  WALKING_DISTANCE_STEP_FACTOR,
  WALKING_DISTANCE_STEP_TOLERANCE,
} from "../../../constants";
import { isValidCalendarDate } from "../../weight/logic/weightLogic";

export function isValidWalkingDistanceKm(distanceKm: unknown): distanceKm is number {
  if (typeof distanceKm !== "number" || !Number.isFinite(distanceKm)) return false;
  if (distanceKm < MIN_WALKING_DISTANCE_KM || distanceKm > MAX_WALKING_DISTANCE_KM) return false;
  const scaled = distanceKm * WALKING_DISTANCE_STEP_FACTOR;
  return Math.abs(scaled - Math.round(scaled)) < WALKING_DISTANCE_STEP_TOLERANCE;
}

export function isWalkingDistanceDateAllowed(recordedDate: unknown, today: string): boolean {
  if (!isValidCalendarDate({ dateText: recordedDate })) return false;
  const dateText = recordedDate as string;
  if (dateText > today) return false;
  const pastDays = Math.round(
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${dateText}T00:00:00Z`)) / MILLISECONDS_PER_DAY,
  );
  return pastDays <= WALKING_DISTANCE_MAX_PAST_DAYS;
}
