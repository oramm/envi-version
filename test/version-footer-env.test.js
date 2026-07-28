const test = require("node:test");
const assert = require("node:assert/strict");
const { VersionFooter } = require("../dist/react/VersionFooter.js");

// Regression: VersionFooter used to default to `readBuildInfo()` with no
// `env`, which reads `process.env` — undefined in a Vite browser bundle —
// and silently rendered "<release> (dev)" on production (the bug that
// shipped with FIDman's first push). `env` is now a required prop at the
// type level; this test guards the runtime fallback for callers that
// bypass TypeScript (plain JS, `as any`, spreading `{}`).
test("VersionFooter throws when called with neither `env` nor `info` (would otherwise silently show a fake dev version)", () => {
  assert.throws(() => VersionFooter({}), /requires an explicit `env`/);
  assert.throws(() => VersionFooter(undefined), /requires an explicit `env`/);
});

// These unit tests call VersionFooter directly (no React render tree), so
// with valid props it reaches React.useState and React itself throws
// "Invalid hook call" — that's an artifact of calling a component outside
// a render, not our concern. What we're guarding is that OUR check does
// not fire (a different error message) once `env` or `info` is present.
test("VersionFooter's env/info guard does not fire when `env` is given explicitly", () => {
  assert.throws(
    () => VersionFooter({ env: { VITE_APP_RELEASE: "5.0" } }),
    /useState/
  );
});

test("VersionFooter's env/info guard does not fire when a precomputed `info` is given", () => {
  assert.throws(
    () =>
      VersionFooter({
        info: {
          release: "5.0",
          build: "2026.07.28.3",
          commit: "f22af68",
          builtAt: "2026-07-28T10:15:00.000Z",
          label: "5.0 (2026.07.28.3)",
        },
      }),
    /useState/
  );
});
