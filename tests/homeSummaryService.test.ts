import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { InMemoryHomeRepository } from "../src/repositories/inMemoryHomeRepository";
import { ServiceError } from "../src/errors/errorDefinitions";
import { HomeSummaryService } from "../src/services/home/homeSummaryService";

class MissingUserRepository extends InMemoryHomeRepository {
  calls = 0;
  override async findUser() {
    this.calls++;
    return null;
  }
}

function serviceError(code: string) {
  return (error: unknown): boolean => {
    assert.ok(error instanceof ServiceError);
    assert.equal(error.code, code);
    return true;
  };
}

describe("HomeSummaryService", () => {
  it("不正な period なら INVALID_PERIOD を投げ、Repository を呼ばない", async () => {
    const repo = new MissingUserRepository();
    const service = new HomeSummaryService(repo, () => "2026-12-30");
    for (const period of ["year", "", 1]) {
      await assert.rejects(
        service.getHomeSummary({ userId: "usr_me", period }),
        serviceError("INVALID_PERIOD"),
      );
    }
    assert.equal(repo.calls, 0);
  });

  it("ユーザー ID がなければ UNAUTHORIZED を投げる", async () => {
    const repo = new MissingUserRepository();
    const service = new HomeSummaryService(repo, () => "2026-12-30");
    for (const userId of [undefined, null, "", 123]) {
      await assert.rejects(
        service.getHomeSummary({ userId, period: "year" }),
        serviceError("UNAUTHORIZED"),
      );
    }
    assert.equal(repo.calls, 0);
  });
});
