// DynamoDB 導入前のインメモリ実装。起動確認や単体テストに使う。
import { SAMPLE_ME, SAMPLE_PAIR_ID, SAMPLE_PARTNER } from "../constants";
import type {
  ActivateTravelChallengeInput,
  ActivateTravelChallengeOutput,
  FindPartnerInput,
  FindPartnerOutput,
  FindUserInput,
  FindUserOutput,
  ListTravelStatesByScopeInput,
  ListTravelStatesByScopeOutput,
  SaveTravelStatesByScopeInput,
  SaveTravelStatesByScopeOutput,
  TravelChallengeStateRecord,
  UserRecord,
} from "./models";
import type { TravelChallengeRepository } from "./travelChallengeRepository";

export interface InMemoryTravelSeed {
  listUsers?: UserRecord[];
  mapTravelStatesByScopeId?: Record<string, TravelChallengeStateRecord[]>;
}

export class InMemoryTravelChallengeRepository implements TravelChallengeRepository {
  private readonly mapUserById = new Map<string, UserRecord>();
  private readonly mapTravelStatesByScopeId = new Map<string, TravelChallengeStateRecord[]>();

  constructor(seed: InMemoryTravelSeed = createDefaultTravelSeed()) {
    for (const user of seed.listUsers ?? []) {
      this.mapUserById.set(user.userId, { ...user });
    }
    for (const [scopeId, listStates] of Object.entries(seed.mapTravelStatesByScopeId ?? {})) {
      this.mapTravelStatesByScopeId.set(
        scopeId,
        listStates.map((state) => ({ ...state, mapDistanceKmByUserId: { ...state.mapDistanceKmByUserId } })),
      );
    }
  }

  async findUser({ userId }: FindUserInput): Promise<FindUserOutput> {
    const user = this.mapUserById.get(userId);
    return user ? { ...user } : null;
  }

  async findPartner({ userId }: FindPartnerInput): Promise<FindPartnerOutput> {
    const me = this.mapUserById.get(userId);
    if (!me?.pairId) return null;
    for (const user of this.mapUserById.values()) {
      if (user.pairId === me.pairId && user.userId !== userId) {
        return { ...user };
      }
    }
    return null;
  }

  async listTravelStatesByScope({ scopeId }: ListTravelStatesByScopeInput): Promise<ListTravelStatesByScopeOutput> {
    const listStates = this.mapTravelStatesByScopeId.get(scopeId) ?? [];
    return listStates.map((state) => ({
      ...state,
      mapDistanceKmByUserId: { ...state.mapDistanceKmByUserId },
    }));
  }

  async saveTravelStatesByScope({ scopeId, listStates }: SaveTravelStatesByScopeInput): Promise<SaveTravelStatesByScopeOutput> {
    this.mapTravelStatesByScopeId.set(
      scopeId,
      listStates.map((state) => ({ ...state, mapDistanceKmByUserId: { ...state.mapDistanceKmByUserId } })),
    );
  }

  async activateTravelChallenge({ scopeId, courseId, now }: ActivateTravelChallengeInput): Promise<ActivateTravelChallengeOutput> {
    const listStates = (this.mapTravelStatesByScopeId.get(scopeId) ?? []).map((state) => ({
      ...state,
      displayed: false,
      mapDistanceKmByUserId: { ...state.mapDistanceKmByUserId },
    }));
    const existingIndex = listStates.findIndex((state) => state.courseId === courseId);
    let activated: TravelChallengeStateRecord;
    if (existingIndex >= 0) {
      const existing = listStates[existingIndex]!;
      activated = {
        ...existing,
        displayed: true,
        status: existing.status === "not_started" ? "in_progress" : existing.status,
        startedAt: existing.startedAt ?? now,
      };
      listStates[existingIndex] = activated;
    } else {
      activated = {
        scopeId,
        courseId,
        status: "in_progress",
        displayed: true,
        startedAt: now,
        mapDistanceKmByUserId: {},
      };
      listStates.push(activated);
    }
    this.mapTravelStatesByScopeId.set(scopeId, listStates);
    return { ...activated, mapDistanceKmByUserId: { ...activated.mapDistanceKmByUserId } };
  }
}

export const sharedTravelChallengeRepository = new InMemoryTravelChallengeRepository();

function createDefaultTravelSeed(): InMemoryTravelSeed {
  return {
    listUsers: [{ ...SAMPLE_ME }, { ...SAMPLE_PARTNER }],
    mapTravelStatesByScopeId: {
      [SAMPLE_PAIR_ID]: [
        {
          scopeId: SAMPLE_PAIR_ID,
          courseId: "kanto",
          status: "in_progress",
          displayed: true,
          startedAt: "2026-11-01T20:15:00+09:00",
          mapDistanceKmByUserId: { [SAMPLE_ME.userId]: 18.4, [SAMPLE_PARTNER.userId]: 31.2 },
        },
        {
          scopeId: SAMPLE_PAIR_ID,
          courseId: "japan",
          status: "in_progress",
          displayed: false,
          startedAt: "2026-11-01T20:15:00+09:00",
          mapDistanceKmByUserId: { [SAMPLE_ME.userId]: 18.4, [SAMPLE_PARTNER.userId]: 31.2 },
        },
      ],
    },
  };
}
