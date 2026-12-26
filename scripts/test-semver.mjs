import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  compareSemver,
  formatSemver,
  isNewerVersion,
  parseSemver,
  shouldShowUpdateBanner,
} from "../src/lib/semver.ts";

describe("parseSemver", () => {
  it("parses valid major.minor.patch versions with optional v/V prefix", () => {
    assert.deepEqual(parseSemver("1.0.0"), { major: 1, minor: 0, patch: 0 });
    assert.deepEqual(parseSemver("v1.2.3"), { major: 1, minor: 2, patch: 3 });
    assert.deepEqual(parseSemver("V1.10.24"), { major: 1, minor: 10, patch: 24 });
    assert.deepEqual(parseSemver("  v0.1.0  "), { major: 0, minor: 1, patch: 0 });
  });

  it("rejects prereleases, leading zeros, partial strings, and malformed values", () => {
    assert.equal(parseSemver(""), null);
    assert.equal(parseSemver("1.0"), null);
    assert.equal(parseSemver("01.0.0"), null);
    assert.equal(parseSemver("1.01.0"), null);
    assert.equal(parseSemver("1.0.01"), null);
    assert.equal(parseSemver("1.0.1-rc.1"), null);
    assert.equal(parseSemver("v1.0.1-beta"), null);
    assert.equal(parseSemver("abc"), null);
    assert.equal(parseSemver("1.0.0.0"), null);
  });
});

describe("compareSemver and isNewerVersion", () => {
  it("detects patch and multi-digit minor upgrades numerically", () => {
    assert.equal(isNewerVersion("1.0.0", "1.0.1"), true);
    assert.equal(isNewerVersion("1.9.0", "1.10.0"), true);
    assert.equal(isNewerVersion("1.99.99", "2.0.0"), true);
  });

  it("handles v prefix variants", () => {
    assert.equal(isNewerVersion("v1.0.0", "1.0.1"), true);
    assert.equal(isNewerVersion("1.0.0", "v1.0.1"), true);
    assert.equal(isNewerVersion("V1.0.0", "v1.0.1"), true);
    assert.equal(isNewerVersion("v1.0.0", "1.0.0"), false);
  });

  it("returns false for equal, downgrade, prerelease, and invalid versions", () => {
    assert.equal(isNewerVersion("1.0.0", "1.0.0"), false);
    assert.equal(isNewerVersion("1.1.0", "1.0.9"), false);
    assert.equal(isNewerVersion("2.0.0", "1.99.99"), false);
    assert.equal(isNewerVersion("1.0.0", "1.0.1-rc.1"), false);
    assert.equal(isNewerVersion("1.0.0", ""), false);
    assert.equal(isNewerVersion("bad", "1.0.1"), false);
    assert.equal(
      compareSemver({ major: 1, minor: 9, patch: 0 }, { major: 1, minor: 10, patch: 0 }),
      -1,
    );
    assert.equal(
      compareSemver({ major: 1, minor: 10, patch: 0 }, { major: 1, minor: 10, patch: 0 }),
      0,
    );
  });
});

describe("formatSemver", () => {
  it("normalizes display strings with a lowercase v prefix", () => {
    assert.equal(formatSemver("1.0.0"), "v1.0.0");
    assert.equal(formatSemver("v1.0.1"), "v1.0.1");
    assert.equal(formatSemver("V1.2.3"), "v1.2.3");
  });
});

describe("shouldShowUpdateBanner", () => {
  it("hides dismissed version and older versions, shows strictly newer version", () => {
    assert.equal(shouldShowUpdateBanner("1.0.1", null), true);
    assert.equal(shouldShowUpdateBanner("1.0.1", "1.0.1"), false);
    assert.equal(shouldShowUpdateBanner("1.0.0", "1.0.1"), false);
    assert.equal(shouldShowUpdateBanner("1.0.2", "1.0.1"), true);
    assert.equal(shouldShowUpdateBanner("1.0.1", "v1.0.1"), false);
    assert.equal(shouldShowUpdateBanner("1.0.2", "invalid"), true);
    assert.equal(shouldShowUpdateBanner("1.0.2-rc.1", null), false);
  });
});
