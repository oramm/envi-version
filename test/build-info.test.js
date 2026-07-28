const test = require("node:test");
const assert = require("node:assert/strict");
const { readBuildInfo, toMajorMinor } = require("../dist/build-info.js");

test("readBuildInfo returns the dev sentinel on empty env", () => {
  const info = readBuildInfo({});
  assert.equal(info.release, "dev");
  assert.equal(info.build, "dev");
  assert.equal(info.commit, "dev");
  assert.equal(info.builtAt, "dev");
  assert.equal(info.label, "dev (dev)");
});

test("readBuildInfo builds the label from release + build when release is known but build vars are missing (local dev)", () => {
  const info = readBuildInfo({ VITE_APP_RELEASE: "5.0" });
  assert.equal(info.release, "5.0");
  assert.equal(info.build, "dev");
  assert.equal(info.label, "5.0 (dev)");
});

test("readBuildInfo returns a full label when all browser (VITE_APP_*) vars are present", () => {
  const info = readBuildInfo({
    VITE_APP_RELEASE: "5.0",
    VITE_APP_BUILD: "2026.07.28.3",
    VITE_APP_COMMIT: "f22af68",
    VITE_APP_BUILT_AT: "2026-07-28T10:15:00.000Z",
  });
  assert.deepEqual(info, {
    release: "5.0",
    build: "2026.07.28.3",
    commit: "f22af68",
    builtAt: "2026-07-28T10:15:00.000Z",
    label: "5.0 (2026.07.28.3)",
  });
});

test("readBuildInfo returns a full label when all server (APP_*) vars are present", () => {
  const info = readBuildInfo({
    APP_RELEASE: "3.0",
    APP_BUILD: "2026.07.28.1",
    APP_COMMIT: "abc1234",
    APP_BUILT_AT: "2026-07-28T09:00:00.000Z",
  });
  assert.equal(info.label, "3.0 (2026.07.28.1)");
});

test("readBuildInfo prefers browser (VITE_APP_*) vars over server (APP_*) vars when both are present", () => {
  const info = readBuildInfo({
    VITE_APP_RELEASE: "5.0",
    VITE_APP_BUILD: "2026.07.28.3",
    VITE_APP_COMMIT: "f22af68",
    VITE_APP_BUILT_AT: "2026-07-28T10:15:00.000Z",
    APP_RELEASE: "3.0",
    APP_BUILD: "2026.07.28.1",
    APP_COMMIT: "abc1234",
    APP_BUILT_AT: "2026-07-28T09:00:00.000Z",
  });
  assert.equal(info.release, "5.0");
});

// Regression: a consuming app's package.json `version` must be valid
// semver ("5.0.0"), not a hand-rolled "5.0" (not valid semver). readBuildInfo
// used to pass `release` through verbatim, which forced every consuming
// repo into an invalid package.json just to get a two-part label.
test("toMajorMinor shortens a full semver string to MAJOR.MINOR", () => {
  assert.equal(toMajorMinor("5.0.0"), "5.0");
  assert.equal(toMajorMinor("3.0.0"), "3.0");
  assert.equal(toMajorMinor("0.1.0"), "0.1");
  assert.equal(toMajorMinor("5.0"), "5.0"); // already short: unchanged
});

test("readBuildInfo shortens release to MAJOR.MINOR even when package.json version is full semver (5.0.0)", () => {
  const info = readBuildInfo({
    APP_RELEASE: "5.0.0",
    APP_BUILD: "2026.07.28.3",
    APP_COMMIT: "f22af68",
    APP_BUILT_AT: "2026-07-28T10:15:00.000Z",
  });
  assert.equal(info.release, "5.0");
  assert.equal(info.label, "5.0 (2026.07.28.3)");
});
