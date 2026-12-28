// 旅チャレンジの累計距離・進捗率・次のチェックポイント・現在地の計算。
// 副作用のない純粋関数だけを置く。
import type { components } from "../../../generated/api-types";
import type {
  CheckpointRecord,
  TravelChallengeRecord,
  WalkSessionRecord,
} from "../../../repositories/homeRepository";
import { round1 } from "./periodDiffLogic";

type HomeTravelChallenge = NonNullable<components["schemas"]["HomeSummary"]["travel_challenge"]>;
type NextCheckpoint = components["schemas"]["NextCheckpoint"];

/** 実測の散歩距離の累計（km）。距離は手動加算しない */
export function totalWalkDistanceKm(walks: WalkSessionRecord[]): number {
  return round1(walks.reduce((sum, w) => sum + w.distanceM, 0) / 1000);
}

/** コース全体に対する進捗率（0〜1） */
export function progressRate(totalKm: number, courseKm: number): number {
  if (courseKm <= 0) return 0;
  return Math.min(1, Math.max(0, Math.round((totalKm / courseKm) * 1000) / 1000));
}

/** 自分の累計距離を基準に、次のチェックポイントと残り距離を返す。全通過なら null */
export function nextCheckpoint(checkpoints: CheckpointRecord[], myTotalKm: number): NextCheckpoint {
  const next = [...checkpoints]
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .find((c) => c.distanceKm > myTotalKm);
  if (!next) return null;
  return { name: next.name, remaining_km: round1(next.distanceKm - myTotalKm) };
}

/**
 * 実道路ルート上の現在地。ルート座標がない場合は計算できないため null。
 * ルート座標を保存するようになったら、進捗率から座標を補間する。
 */
export function currentPosition(
  _route: { lat: number; lng: number }[] | null,
  _rate: number,
): { lat: number; lng: number } | null {
  return null;
}

/** ホームのミニマップに出す旅チャレンジ概要を組み立てる */
export function buildHomeTravelChallenge(
  challenge: TravelChallengeRecord | null,
  meWalks: WalkSessionRecord[],
  partnerWalks: WalkSessionRecord[] | null,
): HomeTravelChallenge | null {
  if (!challenge || !challenge.displayed) return null;
  const meTotal = totalWalkDistanceKm(meWalks);
  const partnerTotal = partnerWalks ? totalWalkDistanceKm(partnerWalks) : null;
  return {
    course_id: challenge.courseId,
    course_name: challenge.courseName,
    displayed: challenge.displayed,
    total_distance_km: challenge.totalDistanceKm,
    me_total_distance_km: meTotal,
    partner_total_distance_km: partnerTotal,
    distance_diff_km: partnerTotal == null ? null : round1(Math.abs(meTotal - partnerTotal)),
    next_checkpoint: nextCheckpoint(challenge.checkpoints, meTotal),
  };
}
