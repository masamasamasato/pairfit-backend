import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { FindUserInput, FindUserOutput } from "../src/repositories/models";
import { InMemoryHomeRepository } from "../src/repositories/inMemoryHomeRepository";
import {
  NotFoundError,
  ServiceError,
  UnauthorizedError,
  ValidationError,
} from "../src/services/errors";
import { HomeSummaryService } from "../src/services/home/homeSummaryService";

class MissingUserRepository extends InMemoryHomeRepository {
  calls = 0;
  override async findUser(_input: FindUserInput): Promise<FindUserOutput> {
    this.calls++;
    return null;
  }
}

function serviceError(type: { prototype: ServiceError }, code: string) {
  return (error: unknown): boolean => {
    assert.ok(error instanceof ServiceError);
    assert.ok(Object.getPrototypeOf(error) === type.prototype);
    assert.equal(error.code, code);
    assert.ok(error.message.length > 0);
    return true;
  };
}

describe("HomeSummaryService", () => {
  it("存在しないユーザーなら NotFoundError を投げる", async () => {
    const service = new HomeSummaryService(new MissingUserRepository(), () => "2026-12-30");
    await assert.rejects(
      service.getHomeSummary({ userId: "usr_none", period: "week" }),
      serviceError(NotFoundError, "PROFILE_NOT_FOUND"),
    );
  });

  it("不正な period なら ValidationError を投げ、Repository を呼ばない", async () => {
    const repo = new MissingUserRepository();
    const service = new HomeSummaryService(repo, () => "2026-12-30");
    for (const period of ["year", "", 1]) {
      await assert.rejects(
        service.getHomeSummary({ userId: "usr_me", period }),
        serviceError(ValidationError, "INVALID_REQUEST"),
      );
    }
    assert.equal(repo.calls, 0);
  });

  it("ユーザー ID がなければ UnauthorizedError を投げる", async () => {
    const repo = new MissingUserRepository();
    const service = new HomeSummaryService(repo, () => "2026-12-30");
    for (const userId of [undefined, null, "", 123]) {
      await assert.rejects(
        service.getHomeSummary({ userId, period: "year" }),
        serviceError(UnauthorizedError, "UNAUTHORIZED"),
      );
    }
    assert.equal(repo.calls, 0);
  });

  it("period を省略すると week で集計する", async () => {
    const service = new HomeSummaryService(new InMemoryHomeRepository(), () => "2026-12-30");
    const result = await service.getHomeSummary({ userId: "usr_me" });
    assert.equal(result.period, "week");
  });
});
