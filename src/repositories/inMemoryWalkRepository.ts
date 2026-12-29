// DynamoDB 導入前のインメモリ実装。起動確認や単体テストに使う。
import { SAMPLE_ME, SAMPLE_PAIR_ID } from "../constants";
import type { WalkRepository } from "./walkRepository";
import type {
  AddWalkDistanceToTravelInput,
  DeleteWalkSessionInput,
  DeleteWalkSessionOutput,
  AddWalkDistanceToTravelOutput,
  FindUserInput,
  LinkSpotsToWalkInput,
  LinkSpotsToWalkOutput,
  SaveWalkSessionInput,
  SaveWalkSessionOutput,
  FindUserOutput,
  FindWalkSessionInput,
  FindWalkSessionOutput,
  ListSpotsByScopeInput,
  ListSpotsByScopeOutput,
  ListSpotsByWalkInput,
  ListSpotsByWalkOutput,
  ListWalkSessionsInput,
  ListWalkSessionsOutput,
  SpotRecord,
  UserRecord,
  WalkSessionRecord,
} from "./models";

export interface InMemoryWalkSeed {
  listUsers?: UserRecord[];
  mapWalkSessionsByUserId?: Record<string, WalkSessionRecord[]>;
  mapSpotsByScopeId?: Record<string, SpotRecord[]>;
}

export class InMemoryWalkRepository implements WalkRepository {
  private readonly mapUserById = new Map<string, UserRecord>();
  private readonly mapWalkSessionsByUserId = new Map<string, WalkSessionRecord[]>();
  private readonly mapSpotsByScopeId = new Map<string, SpotRecord[]>();
  readonly mapTravelDeltaMByUserId = new Map<string, number>();

  constructor(seed: InMemoryWalkSeed = createDefaultWalkSeed()) {
    for (const user of seed.listUsers ?? []) {
      this.mapUserById.set(user.userId, { ...user });
    }
    for (const [userId, listWalks] of Object.entries(seed.mapWalkSessionsByUserId ?? {})) {
      this.mapWalkSessionsByUserId.set(userId, listWalks.map((walk) => ({ ...walk })));
    }
    for (const [scopeId, listSpots] of Object.entries(seed.mapSpotsByScopeId ?? {})) {
      this.mapSpotsByScopeId.set(scopeId, listSpots.map((spot) => ({ ...spot, listPhotoS3Keys: [...spot.listPhotoS3Keys] })));
    }
  }

  async findUser({ userId }: FindUserInput): Promise<FindUserOutput> {
    const user = this.mapUserById.get(userId);
    return user ? { ...user } : null;
  }

  async listWalkSessions({ userId }: ListWalkSessionsInput): Promise<ListWalkSessionsOutput> {
    const listWalks = this.mapWalkSessionsByUserId.get(userId) ?? [];
    return listWalks.map((walk) => ({ ...walk }));
  }

  async findWalkSession({ userId, walkId }: FindWalkSessionInput): Promise<FindWalkSessionOutput> {
    const listWalks = this.mapWalkSessionsByUserId.get(userId) ?? [];
    const found = listWalks.find((walk) => (walk.walkId ?? walk.startedAt) === walkId);
    return found ? { ...found } : null;
  }

  async listSpotsByScope({ scopeId }: ListSpotsByScopeInput): Promise<ListSpotsByScopeOutput> {
    const listSpots = this.mapSpotsByScopeId.get(scopeId) ?? [];
    return listSpots.map((spot) => ({ ...spot, listPhotoS3Keys: [...spot.listPhotoS3Keys] }));
  }

  async listSpotsByWalk({ scopeId, walkId }: ListSpotsByWalkInput): Promise<ListSpotsByWalkOutput> {
    const listSpots = this.mapSpotsByScopeId.get(scopeId) ?? [];
    return listSpots
      .filter((spot) => spot.walkId === walkId)
      .map((spot) => ({ ...spot, listPhotoS3Keys: [...spot.listPhotoS3Keys] }));
  }

  async saveWalkSession({ userId, walk }: SaveWalkSessionInput): Promise<SaveWalkSessionOutput> {
    const listWalks = this.mapWalkSessionsByUserId.get(userId) ?? [];
    const saved = { ...walk };
    listWalks.push(saved);
    this.mapWalkSessionsByUserId.set(userId, listWalks);
    return { ...saved };
  }

  async linkSpotsToWalk({ scopeId, walkId, listSpotIds }: LinkSpotsToWalkInput): Promise<LinkSpotsToWalkOutput> {
    const setTargetIds = new Set(listSpotIds);
    const listSpots = this.mapSpotsByScopeId.get(scopeId) ?? [];
    const listLinked: SpotRecord[] = [];
    for (const spot of listSpots) {
      // すでに別の散歩に紐づくスポットは移動しない
      if (setTargetIds.has(spot.spotId) && (spot.walkId == null)) {
        spot.walkId = walkId;
        listLinked.push({ ...spot, listPhotoS3Keys: [...spot.listPhotoS3Keys] });
      }
    }
    return listLinked;
  }

  async addWalkDistanceToTravel({ userId, deltaDistanceM }: AddWalkDistanceToTravelInput): Promise<AddWalkDistanceToTravelOutput> {
    const current = this.mapTravelDeltaMByUserId.get(userId) ?? 0;
    this.mapTravelDeltaMByUserId.set(userId, Math.max(0, current + deltaDistanceM));
  }

  async deleteWalkSession({ userId, scopeId, walkId }: DeleteWalkSessionInput): Promise<DeleteWalkSessionOutput> {
    const listWalks = this.mapWalkSessionsByUserId.get(userId) ?? [];
    const index = listWalks.findIndex((walk) => (walk.walkId ?? walk.startedAt) === walkId);
    if (index < 0) return null;
    const [removed] = listWalks.splice(index, 1);
    this.mapWalkSessionsByUserId.set(userId, listWalks);
    if (removed) {
      const current = this.mapTravelDeltaMByUserId.get(userId) ?? 0;
      this.mapTravelDeltaMByUserId.set(userId, Math.max(0, current - removed.distanceM));
    }
    if (!removed) return null;
    // 削除した散歩に紐づくスポットは残し、紐づけだけを外す（ペア解除後も見つかるよう全スコープを対象にする）
    // walkId のない旧形式の記録は開始日時をIDにするため、他ユーザーと一致しうる。その場合は他ユーザー・他ペアのスコープを対象から外す
    const setOtherScopeIds = new Set<string>();
    if (removed.walkId == null) {
      for (const other of this.mapUserById.values()) {
        if (other.userId === userId || (other.pairId != null && other.pairId === scopeId)) continue;
        setOtherScopeIds.add(other.userId);
        if (other.pairId != null) setOtherScopeIds.add(other.pairId);
      }
    }
    for (const [storedScopeId, listSpots] of this.mapSpotsByScopeId) {
      if (setOtherScopeIds.has(storedScopeId)) continue;
      for (const spot of listSpots) {
        if (spot.walkId === walkId) spot.walkId = null;
      }
    }
    return { ...removed };
  }
}

function createDefaultWalkSeed(): InMemoryWalkSeed {
  return {
    listUsers: [{ ...SAMPLE_ME }],
    mapWalkSessionsByUserId: {
      [SAMPLE_ME.userId]: [
        {
          walkId: "walk_sample_01",
          title: "皇居外苑〜丸の内",
          startedAt: "2026-12-27T06:40:00+09:00",
          endedAt: "2026-12-27T07:22:00+09:00",
          distanceM: 3450,
          durationSec: 2520,
          routeGeojson: {
            type: "LineString",
            coordinates: [[139.7528, 35.6852], [139.7671, 35.6812]],
          },
        },
      ],
    },
    mapSpotsByScopeId: {
      [SAMPLE_PAIR_ID]: [
        {
          spotId: "spot_sample_01",
          pairId: SAMPLE_PAIR_ID,
          createdByUserId: SAMPLE_ME.userId,
          name: "川沿いのベンチ",
          lat: 35.6798,
          lng: 139.7655,
          memo: "夕焼けがきれい",
          walkId: "walk_sample_01",
          createdAt: "2026-12-27T06:58:00+09:00",
          listPhotoS3Keys: [`spots/${SAMPLE_PAIR_ID}/spot_sample_01/photo_01.jpg`],
        },
      ],
    },
  };
}
