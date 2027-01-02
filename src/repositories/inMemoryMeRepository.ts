// DynamoDB 導入前のインメモリ実装。起動確認や単体テストに使う。
import type { MeRepository } from "./meRepository";
import type {
  DeleteAllWalkSessionsInput,
  DeleteAllWalkSessionsOutput,
  DeleteAllWeightLogsInput,
  DeleteAllWeightLogsOutput,
  DeleteUserInput,
  DeleteUserOutput,
  FindPairByUserInput,
  FindPairByUserOutput,
  FindUserInput,
  FindUserOutput,
  ListWeightLogsInput,
  ListWeightLogsOutput,
  PairRecord,
  ResetTravelChallengesInput,
  ListTravelStatesByScopeInput,
  ListTravelStatesByScopeOutput,
  ListUserWalkSessionsInput,
  ListUserWalkSessionsOutput,
  ResetTravelChallengesOutput,
  SaveUserInput,
  SaveUserOutput,
  SaveWeightLogInput,
  SaveWeightLogOutput,
  TravelChallengeStateRecord,
  UserRecord,
  WalkSessionRecord,
  WeightLogRecord,
} from "./models";
import { LIST_TRAVEL_COURSE_MASTERS, SAMPLE_ME, SAMPLE_PAIR_ID, SAMPLE_PARTNER } from "../constants";

export interface InMemoryMeSeed {
  listUsers?: UserRecord[];
  listPairs?: PairRecord[];
  mapWeightLogsByUserId?: Record<string, WeightLogRecord[]>;
  mapWalkSessionsByUserId?: Record<string, WalkSessionRecord[]>;
  mapTravelStatesByScopeId?: Record<string, TravelChallengeStateRecord[]>;
}

export class InMemoryMeRepository implements MeRepository {
  private readonly mapUserById = new Map<string, UserRecord>();
  private readonly listPairs: PairRecord[];
  private readonly mapWeightLogsByUserId = new Map<string, WeightLogRecord[]>();
  private readonly mapWalkSessionsByUserId = new Map<string, WalkSessionRecord[]>();
  private readonly mapTravelStatesByScopeId = new Map<string, TravelChallengeStateRecord[]>();

  constructor(seed: InMemoryMeSeed = createDefaultMeSeed()) {
    for (const user of seed.listUsers ?? []) {
      this.mapUserById.set(user.userId, { ...user });
    }
    this.listPairs = (seed.listPairs ?? []).map((pair) => ({ ...pair }));
    for (const [userId, listLogs] of Object.entries(seed.mapWeightLogsByUserId ?? {})) {
      this.mapWeightLogsByUserId.set(userId, listLogs.map((log) => ({ ...log })));
    }
    for (const [userId, listWalks] of Object.entries(seed.mapWalkSessionsByUserId ?? {})) {
      this.mapWalkSessionsByUserId.set(userId, listWalks.map((walk) => ({ ...walk })));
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

  async findPairByUser({ userId }: FindPairByUserInput): Promise<FindPairByUserOutput> {
    const pair = this.listPairs.find((item) => item.userAId === userId || item.userBId === userId);
    return pair ? { ...pair } : null;
  }

  async listWeightLogs({ userId }: ListWeightLogsInput): Promise<ListWeightLogsOutput> {
    const listLogs = this.mapWeightLogsByUserId.get(userId) ?? [];
    return [...listLogs]
      .sort((earlier, later) => earlier.recordedDate.localeCompare(later.recordedDate))
      .map((log) => ({ ...log }));
  }

  async saveUser({ user }: SaveUserInput): Promise<SaveUserOutput> {
    const saved = { ...user };
    this.mapUserById.set(user.userId, saved);
    return { ...saved };
  }

  async saveWeightLog({ userId, weightLog }: SaveWeightLogInput): Promise<SaveWeightLogOutput> {
    const listLogs = this.mapWeightLogsByUserId.get(userId) ?? [];
    const index = listLogs.findIndex((item) => item.recordedDate === weightLog.recordedDate);
    const saved = { ...weightLog };
    if (index >= 0) {
      listLogs[index] = saved;
    } else {
      listLogs.push(saved);
    }
    this.mapWeightLogsByUserId.set(userId, listLogs);
    return { ...saved };
  }

  async deleteAllWeightLogs({ userId }: DeleteAllWeightLogsInput): Promise<DeleteAllWeightLogsOutput> {
    const listLogs = this.mapWeightLogsByUserId.get(userId) ?? [];
    const deletedCount = listLogs.length;
    this.mapWeightLogsByUserId.set(userId, []);
    return deletedCount;
  }

  async deleteAllWalkSessions({ userId }: DeleteAllWalkSessionsInput): Promise<DeleteAllWalkSessionsOutput> {
    const listWalks = this.mapWalkSessionsByUserId.get(userId) ?? [];
    const deletedCount = listWalks.length;
    this.mapWalkSessionsByUserId.set(userId, []);
    return deletedCount;
  }

  async listWalkSessions({ userId }: ListUserWalkSessionsInput): Promise<ListUserWalkSessionsOutput> {
    return (this.mapWalkSessionsByUserId.get(userId) ?? []).map((walk) => ({ ...walk }));
  }

  async listTravelStatesByScope({ scopeId }: ListTravelStatesByScopeInput): Promise<ListTravelStatesByScopeOutput> {
    return (this.mapTravelStatesByScopeId.get(scopeId) ?? []).map((state) => ({
      ...state,
      mapDistanceKmByUserId: { ...state.mapDistanceKmByUserId },
    }));
  }

  async resetTravelChallenges({ userId }: ResetTravelChallengesInput): Promise<ResetTravelChallengesOutput> {
    let wasReset = false;
    const mapGoalKmByCourseId = new Map<string, number>(
      LIST_TRAVEL_COURSE_MASTERS.map((course) => [course.courseId, course.totalDistanceKm]),
    );
    for (const [scopeId, listStates] of this.mapTravelStatesByScopeId) {
      if (scopeId === userId) {
        this.mapTravelStatesByScopeId.delete(scopeId);
        if (listStates.length > 0) wasReset = true;
        continue;
      }
      // 共有コース（解除したペアを含む）は、本人の距離だけを削除する
      const listUpdatedStates = listStates.map((state) => {
        const mapDistanceByUser = new Map(Object.entries(state.mapDistanceKmByUserId));
        if (!mapDistanceByUser.delete(userId)) return state;
        wasReset = true;
        let status = state.status;
        const goalKm = mapGoalKmByCourseId.get(state.courseId);
        if (
          status === "completed"
          && goalKm !== undefined
          && !Array.from(mapDistanceByUser.values()).some((distanceKm) => distanceKm >= goalKm)
        ) {
          status = "in_progress";
        }
        return { ...state, status, mapDistanceKmByUserId: Object.fromEntries(mapDistanceByUser) };
      });
      this.mapTravelStatesByScopeId.set(scopeId, listUpdatedStates);
    }
    return wasReset;
  }

  async deleteUser({ userId }: DeleteUserInput): Promise<DeleteUserOutput> {
    return this.mapUserById.delete(userId);
  }
}

function createDefaultMeSeed(): InMemoryMeSeed {
  return {
    listUsers: [
      { ...SAMPLE_ME, area: "東京都" },
      { ...SAMPLE_PARTNER, area: "神奈川県" },
    ],
    listPairs: [
      {
        pairId: SAMPLE_PAIR_ID,
        userAId: SAMPLE_ME.userId,
        userBId: SAMPLE_PARTNER.userId,
        inviteCode: null,
        expiresAt: null,
        createdAt: "2026-12-01T09:00:00+09:00",
      },
    ],
    mapWeightLogsByUserId: {
      [SAMPLE_ME.userId]: [{ recordedDate: "2026-12-28", weightKg: 65.0, updatedAt: "2026-12-28T09:00:00+09:00" }],
    },
    mapWalkSessionsByUserId: {
      [SAMPLE_ME.userId]: [{ walkId: "walk_sample_1", startedAt: "2026-12-28T09:00:00+09:00", distanceM: 1800, durationSec: 1200 }],
    },
    mapTravelStatesByScopeId: {
      [SAMPLE_PAIR_ID]: [{
        scopeId: SAMPLE_PAIR_ID,
        courseId: "kanto",
        status: "in_progress",
        displayed: true,
        startedAt: "2026-11-01T20:15:00+09:00",
        mapDistanceKmByUserId: { [SAMPLE_ME.userId]: 18.4, [SAMPLE_PARTNER.userId]: 31.2 },
      }],
    },
  };
}
