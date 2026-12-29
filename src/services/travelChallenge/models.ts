import type { BuildTravelChallengeViewOutput } from "./logic/models";

export type TravelChallengeOutput = BuildTravelChallengeViewOutput;

export interface ListTravelChallengesInput {
  userId: unknown;
}

export interface ListTravelChallengesOutput {
  listCourses: TravelChallengeOutput[];
}

export type ListTravelChallengesFlowInput = ListTravelChallengesInput;
export type ListTravelChallengesFlowOutput = ListTravelChallengesOutput;

export function toListTravelChallengesFlowOutput(
  listCourses: TravelChallengeOutput[],
): ListTravelChallengesFlowOutput {
  return { listCourses };
}
