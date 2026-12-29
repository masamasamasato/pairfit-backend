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

export interface SelectTravelChallengeInput {
  userId: unknown;
  courseId: unknown;
}

export interface SelectTravelChallengeFlowInput extends SelectTravelChallengeInput {
  now: string;
}
export type SelectTravelChallengeOutput = TravelChallengeOutput;
export type SelectTravelChallengeFlowOutput = TravelChallengeOutput;

export function toSelectTravelChallengeFlowOutput(
  course: TravelChallengeOutput,
): SelectTravelChallengeFlowOutput {
  return course;
}
