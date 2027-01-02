// DynamoDB 導入前のインメモリ実装。起動確認や単体テストに使う。
import { SAMPLE_ME, SAMPLE_PAIR_ID, SAMPLE_PARTNER } from "../constants";
import type {
  DeleteSpotByScopeInput,
  DeleteSpotByScopeOutput,
  FindSpotByScopeInput,
  FindSpotByScopeOutput,
  FindUserInput,
  FindUserOutput,
  ListSpotsByScopeInput,
  ListSpotsByScopeOutput,
  SaveSpotInput,
  SaveSpotOutput,
  SpotRecord,
  UpdateSpotByScopeInput,
  UpdateSpotByScopeOutput,
  UpdateUserPairIdInput,
  UpdateUserPairIdOutput,
  MoveSpotsToScopeInput,
  MoveSpotsToScopeOutput,
  UserRecord,
} from "./models";
import type { SpotRepository } from "./spotRepository";

export interface InMemorySpotSeed {
  listUsers?: UserRecord[];
  mapSpotsByScopeId?: Record<string, SpotRecord[]>;
}

export class InMemorySpotRepository implements SpotRepository {
  private readonly mapUserById = new Map<string, UserRecord>();
  private readonly mapSpotsByScopeId = new Map<string, SpotRecord[]>();

  constructor(seed: InMemorySpotSeed = createDefaultSpotSeed()) {
    for (const user of seed.listUsers ?? []) {
      this.mapUserById.set(user.userId, { ...user });
    }
    for (const [scopeId, listSpots] of Object.entries(seed.mapSpotsByScopeId ?? {})) {
      this.mapSpotsByScopeId.set(scopeId, listSpots.map((spot) => ({ ...spot, listPhotoS3Keys: [...spot.listPhotoS3Keys] })));
    }
  }

  async findUser({ userId }: FindUserInput): Promise<FindUserOutput> {
    const user = this.mapUserById.get(userId);
    return user ? { ...user } : null;
  }

  async listSpotsByScope({ scopeId }: ListSpotsByScopeInput): Promise<ListSpotsByScopeOutput> {
    const listSpots = this.mapSpotsByScopeId.get(scopeId) ?? [];
    return listSpots.map((spot) => ({ ...spot, listPhotoS3Keys: [...spot.listPhotoS3Keys] }));
  }

  async findSpotByScope({ scopeId, spotId }: FindSpotByScopeInput): Promise<FindSpotByScopeOutput> {
    const listSpots = this.mapSpotsByScopeId.get(scopeId) ?? [];
    const found = listSpots.find((spot) => spot.spotId === spotId);
    return found ? { ...found, listPhotoS3Keys: [...found.listPhotoS3Keys] } : null;
  }

  async saveSpot({ scopeId, spot }: SaveSpotInput): Promise<SaveSpotOutput> {
    const listSpots = this.mapSpotsByScopeId.get(scopeId) ?? [];
    const index = listSpots.findIndex((item) => item.spotId === spot.spotId);
    const saved: SpotRecord = { ...spot, listPhotoS3Keys: [...spot.listPhotoS3Keys] };
    if (index >= 0) {
      listSpots[index] = saved;
    } else {
      listSpots.push(saved);
    }
    this.mapSpotsByScopeId.set(scopeId, listSpots);
    return { ...saved, listPhotoS3Keys: [...saved.listPhotoS3Keys] };
  }

  async updateSpotByScope({ scopeId, spotId, patch }: UpdateSpotByScopeInput): Promise<UpdateSpotByScopeOutput> {
    const listSpots = this.mapSpotsByScopeId.get(scopeId) ?? [];
    const index = listSpots.findIndex((item) => item.spotId === spotId);
    if (index < 0) return null;
    const current = listSpots[index]!;
    const updated: SpotRecord = {
      ...current,
      name: patch.name !== undefined ? patch.name : current.name,
      memo: patch.memo !== undefined ? patch.memo : current.memo,
      listPhotoS3Keys: patch.listPhotoS3Keys !== undefined ? [...patch.listPhotoS3Keys] : [...current.listPhotoS3Keys],
    };
    listSpots[index] = updated;
    this.mapSpotsByScopeId.set(scopeId, listSpots);
    return { ...updated, listPhotoS3Keys: [...updated.listPhotoS3Keys] };
  }

  async updateUserPairId({ userId, pairId }: UpdateUserPairIdInput): Promise<UpdateUserPairIdOutput> {
    const user = this.mapUserById.get(userId);
    if (!user) return;
    this.mapUserById.set(userId, { ...user, pairId });
  }

  async moveSpotsToScope({ fromScopeId, toScopeId }: MoveSpotsToScopeInput): Promise<MoveSpotsToScopeOutput> {
    if (fromScopeId === toScopeId) return;
    const listFrom = this.mapSpotsByScopeId.get(fromScopeId) ?? [];
    const listTo = this.mapSpotsByScopeId.get(toScopeId) ?? [];
    this.mapSpotsByScopeId.set(toScopeId, [...listTo, ...listFrom.map((spot) => ({ ...spot, pairId: toScopeId, listPhotoS3Keys: [...spot.listPhotoS3Keys] }))]);
    this.mapSpotsByScopeId.delete(fromScopeId);
  }

  async deleteSpotByScope({ scopeId, spotId }: DeleteSpotByScopeInput): Promise<DeleteSpotByScopeOutput> {
    const listSpots = this.mapSpotsByScopeId.get(scopeId) ?? [];
    const index = listSpots.findIndex((spot) => spot.spotId === spotId);
    if (index < 0) return false;
    listSpots.splice(index, 1);
    this.mapSpotsByScopeId.set(scopeId, listSpots);
    return true;
  }
}

function createDefaultSpotSeed(): InMemorySpotSeed {
  return {
    listUsers: [{ ...SAMPLE_ME }, { ...SAMPLE_PARTNER }],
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
