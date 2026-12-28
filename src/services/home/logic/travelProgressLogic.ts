// 旅チャレンジの累計距離・進捗率・次のチェックポイント・現在地の計算。
// 副作用のない純粋関数だけを置く。
import { round1 } from "./periodDiffLogic";

import type {
  BuildHomeTravelChallengeInput,
  BuildHomeTravelChallengeOutput,
  CurrentPositionInput,
  CurrentPositionOutput,
  NextCheckpointInput,
  NextCheckpointOutput,
  ProgressRateInput,
  ProgressRateOutput,
  TotalWalkDistanceKmInput,
  TotalWalkDistanceKmOutput,
} from "./models";

/** 実測の散歩距離の累計（km）。距離は手動加算しない */
export function totalWalkDistanceKm(input: TotalWalkDistanceKmInput): TotalWalkDistanceKmOutput {
  const { walks } = input;
  return round1({ value: walks.reduce((sum, w) => sum + w.distanceM, 0) / 1000 });
}

/** コース全体に対する進捗率（0〜1） */
export function progressRate(input: ProgressRateInput): ProgressRateOutput {
  const { totalKm, courseKm } = input;
  if (courseKm <= 0) return 0;
  return Math.min(1, Math.max(0, Math.round((totalKm / courseKm) * 1000) / 1000));
}

/** 自分の累計距離を基準に、次のチェックポイントと残り距離を返す。全通過なら null */
export function nextCheckpoint(input: NextCheckpointInput): NextCheckpointOutput {
  const { checkpoints, myTotalKm } = input;
  const next = [...checkpoints]
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .find((c) => c.distanceKm > myTotalKm);
  if (!next) return null;
  return { name: next.name, remainingKm: round1({ value: next.distanceKm - myTotalKm }) };
}

/**
 * 実道路ルート上の現在地。ルート座標がない場合は計算できないため null。
 * ルート座標を保存するようになったら、進捗率から座標を補間する。
 */
export function currentPosition(input: CurrentPositionInput): CurrentPositionOutput {
  const { route: _route, rate: _rate } = input;
  return null;
}

/** ホームのミニマップに出す旅チャレンジ概要を組み立てる */
export function buildHomeTravelChallenge(input: BuildHomeTravelChallengeInput): BuildHomeTravelChallengeOutput {
  const { challenge, meWalks, partnerWalks } = input;
  if (!challenge || !challenge.displayed) return null;
  const meTotal = totalWalkDistanceKm({ walks: meWalks });
  const partnerTotal = partnerWalks ? totalWalkDistanceKm({ walks: partnerWalks }) : null;
  return {
    courseId: challenge.courseId,
    courseName: challenge.courseName,
    displayed: challenge.displayed,
    totalDistanceKm: challenge.totalDistanceKm,
    meTotalDistanceKm: meTotal,
    partnerTotalDistanceKm: partnerTotal,
    distanceDiffKm: partnerTotal == null ? null : round1({ value: Math.abs(meTotal - partnerTotal) }),
    nextCheckpoint: nextCheckpoint({ checkpoints: challenge.checkpoints, myTotalKm: meTotal }),
  };
}
