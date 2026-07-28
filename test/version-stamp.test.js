const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const STAMP_SCRIPT = path.resolve(__dirname, "..", "bin", "envi-version-stamp.mjs");

// Fixed committer date, deliberately NOT "today" (whatever day this test
// actually runs on). If the CLI's build date came from the wall clock
// instead of the commit, these assertions would fail on every day except
// the one this test was written on — which is exactly the class of bug
// this regression test guards against.
const FIXED_COMMIT_DATE = "2020-03-15T10:00:00Z";

function runGit(cwd, args, extraEnv) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...extraEnv },
  }).trim();
}

function makeCommit(cwd, message) {
  // Both GIT_COMMITTER_DATE and GIT_AUTHOR_DATE must be pinned — the CLI
  // reads the *committer* date (%cI), but pin both so the fixture is
  // internally consistent and not accidentally order-dependent on git's
  // own defaults.
  runGit(cwd, ["commit", "--allow-empty", "-m", message], {
    GIT_COMMITTER_DATE: FIXED_COMMIT_DATE,
    GIT_AUTHOR_DATE: FIXED_COMMIT_DATE,
  });
}

function setUpFixtureRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "envi-version-stamp-test-"));
  runGit(dir, ["init", "-q"]);
  runGit(dir, ["config", "user.email", "test@example.com"]);
  runGit(dir, ["config", "user.name", "Test"]);
  fs.writeFileSync(
    path.join(dir, "package.json"),
    JSON.stringify({ name: "fixture", version: "1.0.0" }, null, 2)
  );
  runGit(dir, ["add", "package.json"]);
  return dir;
}

function runStamp(cwd) {
  const stdout = execFileSync("node", [STAMP_SCRIPT], { cwd, encoding: "utf8" });
  const env = {};
  for (const line of stdout.trim().split("\n")) {
    const [key, ...rest] = line.split("=");
    env[key] = rest.join("=");
  }
  return env;
}

test("APP_BUILD is derived from the commit's committer date, not the wall clock — same commit built any day yields the same build number", () => {
  const dir = setUpFixtureRepo();
  makeCommit(dir, "first commit of the fixed day");

  const result = runStamp(dir);

  // Expected build date comes ONLY from FIXED_COMMIT_DATE, never from
  // `new Date()` / today's real date.
  assert.equal(result.APP_BUILD, "2020.03.15.1");
  assert.equal(result.VITE_APP_BUILD, "2020.03.15.1");
  assert.equal(result.APP_RELEASE, "1.0.0");

  // builtAt legitimately reflects real wall-clock time (when THIS test ran),
  // not the fixed commit date — it answers "when was this built", so it
  // must differ from the commit date.
  assert.notEqual(result.APP_BUILT_AT.slice(0, 10), "2020-03-15");

  fs.rmSync(dir, { recursive: true, force: true });
});

test("building the same commit again (simulating a CI rerun on a later day) yields an identical release/build/commit — only builtAt differs", () => {
  const dir = setUpFixtureRepo();
  makeCommit(dir, "only commit");

  const first = runStamp(dir);
  // Sleep-free "later day" simulation: the CLI never consults the real
  // clock for release/build/commit, so simply invoking it again (at a
  // different wall-clock instant) is sufficient proof — if it were reading
  // `new Date()` for the date component, a run spanning a UTC midnight
  // boundary could change the result; pinning via the commit makes that
  // impossible regardless of when this second invocation happens.
  const second = runStamp(dir);

  assert.equal(second.APP_RELEASE, first.APP_RELEASE);
  assert.equal(second.APP_BUILD, first.APP_BUILD);
  assert.equal(second.APP_COMMIT, first.APP_COMMIT);
  assert.equal(second.APP_BUILD, "2020.03.15.1");

  fs.rmSync(dir, { recursive: true, force: true });
});

test("ordinal N counts commits reachable from HEAD since the commit date's 00:00 UTC, and HEAD itself always counts (no N=0)", () => {
  const dir = setUpFixtureRepo();
  makeCommit(dir, "commit 1 of the day");
  makeCommit(dir, "commit 2 of the day");

  const result = runStamp(dir);

  assert.equal(result.APP_BUILD, "2020.03.15.2");

  fs.rmSync(dir, { recursive: true, force: true });
});
