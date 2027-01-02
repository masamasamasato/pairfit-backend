import type { TravelChallengeRepository } from "../../../repositories/travelChallengeRepository";
import type { WalkRepository } from "../../../repositories/walkRepository";
import type { WalkingDistanceRepository } from "../../../repositories/walkingDistanceRepository";
import { calcTravelChallengeDistanceKm } from "../logic/travelDistanceLogic";

export async function refreshTravelDistance({
  userId,
  scopeId,
  travelChallengeRepository,
  walkRepository,
  walkingDistanceRepository,
}: {
  userId: string;
  scopeId: string;
  travelChallengeRepository: TravelChallengeRepository;
  walkRepository: WalkRepository;
  walkingDistanceRepository: WalkingDistanceRepository;
}): Promise<void> {
  const [listStates, listWalkSessions, listWalkingDistances] = await Promise.all([
    travelChallengeRepository.listTravelStatesByScope({ scopeId }),
    walkRepository.listWalkSessions({ userId }),
    walkingDistanceRepository.listWalkingDistances({ userId }),
  ]);
  const listUpdated = listStates.map((state) => {
    if (state.status === "not_started" || !state.startedAt) return state;
    const distanceKm = calcTravelChallengeDistanceKm({
      startedAt: state.startedAt,
      listWalkSessions,
      listWalkingDistances,
    });
    return {
      ...state,
      mapDistanceKmByUserId: { ...state.mapDistanceKmByUserId, [userId]: distanceKm },
    };
  });
  await travelChallengeRepository.saveTravelStatesByScope({ scopeId, listStates: listUpdated });
}
