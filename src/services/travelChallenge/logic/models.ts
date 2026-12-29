import type { ColorCode, CourseId, TravelChallengeStateRecord, TravelChallengeStatus } from "../../../repositories/models";

export interface CourseCheckpointMaster {
  readonly name: string;
  readonly distanceKm: number;
  readonly lat: number;
  readonly lng: number;
}

export interface CourseMaster {
  readonly courseId: CourseId;
  readonly courseName: string;
  readonly totalDistanceKm: number;
  readonly listCheckpoints: readonly CourseCheckpointMaster[];
}

export interface BuildTravelChallengeViewInput {
  course: CourseMaster;
  state: TravelChallengeStateRecord | undefined;
  meUserId: string;
  meColorCode?: ColorCode;
  partnerUserId: string | null;
  partnerColorCode?: ColorCode;
}

export interface TravelProgressOutput {
  userId: string;
  colorCode?: ColorCode;
  totalDistanceKm: number;
  progressRate: number;
  currentPosition: { lat: number; lng: number };
}

export interface TravelCheckpointOutput {
  name: string;
  distanceKm: number;
  passedByMe: boolean;
  passedByPartner: boolean;
}

export interface BuildTravelChallengeViewOutput {
  courseId: CourseId;
  courseName: string;
  status: TravelChallengeStatus;
  displayed: boolean;
  startedAt: string | null;
  totalDistanceKm: number;
  me: TravelProgressOutput;
  partner: TravelProgressOutput | null;
  distanceDiffKm: number | null;
  nextCheckpoint: { name: string; remainingKm: number } | null;
  listCheckpoints: TravelCheckpointOutput[];
}
