import { ISO_DATE_LENGTH, JST_OFFSET_MS, METERS_PER_KM } from "../../../constants";
import type { WalkSessionRecord, WalkingDistanceRecord } from "../../../repositories/models";

function jstDateOf(isoText: string): string {
  const time = new Date(isoText);
  if (Number.isNaN(time.getTime())) return isoText.slice(0, ISO_DATE_LENGTH);
  return new Date(time.getTime() + JST_OFFSET_MS).toISOString().slice(0, ISO_DATE_LENGTH);
}

export interface CalcTravelChallengeDistanceKmInput {
  startedAt: string | null;
  listWalkSessions: WalkSessionRecord[];
  listWalkingDistances: WalkingDistanceRecord[];
}

/** 挑戦開始日（日本時間のその日全体）以降について、日ごとに散歩距離と歩行距離の大きい方を合計する */
export function calcTravelChallengeDistanceKm({
  startedAt,
  listWalkSessions,
  listWalkingDistances,
}: CalcTravelChallengeDistanceKmInput): number {
  if (!startedAt) return 0;
  const startDate = jstDateOf(startedAt);
  const mapWalkKmByDate = new Map<string, number>();
  for (const walkSession of listWalkSessions) {
    const date = jstDateOf(walkSession.startedAt);
    if (date < startDate) continue;
    mapWalkKmByDate.set(date, (mapWalkKmByDate.get(date) ?? 0) + walkSession.distanceM / METERS_PER_KM);
  }
  const mapWalkingKmByDate = new Map<string, number>();
  for (const walkingDistance of listWalkingDistances) {
    if (walkingDistance.recordedDate < startDate) continue;
    mapWalkingKmByDate.set(walkingDistance.recordedDate, walkingDistance.distanceKm);
  }
  const setDates = new Set([...mapWalkKmByDate.keys(), ...mapWalkingKmByDate.keys()]);
  let totalKm = 0;
  for (const date of setDates) {
    totalKm += Math.max(mapWalkKmByDate.get(date) ?? 0, mapWalkingKmByDate.get(date) ?? 0);
  }
  return totalKm;
}
