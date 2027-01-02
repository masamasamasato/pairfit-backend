export interface SaveWalkingDistanceInput {
  userId: unknown;
  recordedDate: unknown;
  isValidBody: boolean;
  distanceKm?: unknown;
  source?: unknown;
}

export interface SaveWalkingDistanceOutput {
  recordedDate: string;
  distanceKm: number;
  source: "healthkit";
  updatedAt: string;
}

export interface SaveWalkingDistanceFlowInput extends SaveWalkingDistanceInput {
  now: string;
  today: string;
}
export type SaveWalkingDistanceFlowOutput = SaveWalkingDistanceOutput;
