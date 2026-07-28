#!/usr/bin/env node
/**
 * envi-version-stamp — computes MAJOR.MINOR.build.commit.builtAt from the
 * consuming app's package.json + git history, and prints them as
 * shell-assignable env lines (both VITE_APP_* and APP_* prefixes).
 *
 * Must run in CI, before the build, with full git history
 * (`actions/checkout` with `fetch-depth: 0`). On a shallow checkout it
 * fails loudly instead of silently printing a wrong build number.
 *
 * git is a build-time-only source — never read at runtime by the library.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function run(args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function fail(message) {
  console.error(`envi-version-stamp: ${message}`);
  process.exit(1);
}

function main() {
  let isShallow;
  try {
    isShallow = run(["rev-parse", "--is-shallow-repository"]);
  } catch (error) {
    fail(`not a git repository or git is unavailable (${error.message})`);
    return;
  }

  if (isShallow === "true") {
    fail(
      "shallow git checkout detected (git rev-parse --is-shallow-repository = true). " +
        "The build number counts commits on main for today, which requires full history. " +
        "Fix: use `actions/checkout` with `fetch-depth: 0` in the CI workflow."
    );
    return;
  }

  const packageJsonPath = resolve(process.cwd(), "package.json");
  let version;
  try {
    const pkg = JSON.parse(readFileSync(packageJsonPath, "utf8"));
    version = pkg.version;
  } catch (error) {
    fail(`cannot read version from ${packageJsonPath} (${error.message})`);
    return;
  }
  if (!version) {
    fail(`package.json at ${packageJsonPath} has no "version" field`);
    return;
  }

  const commit = run(["rev-parse", "--short", "HEAD"]);

  // The build date MUST come from HEAD's commit, not the wall clock — two
  // builds of the same commit (e.g. a `gh run rerun` on a later day) must
  // yield an identical number, because the number identifies the code, not
  // the CI run. `%cI` is the committer date in the committer's own offset,
  // so it is converted through `Date` (which normalises to UTC internally)
  // before slicing — never sliced directly off the raw `%cI` string.
  const committerDateIso = run(["log", "-1", "--format=%cI", "HEAD"]);
  const commitDate = new Date(committerDateIso);
  const isoDate = commitDate.toISOString().slice(0, 10); // RRRR-MM-DD (UTC)
  const dotDate = isoDate.replaceAll("-", "."); // RRRR.MM.DD

  // Build ordinal N: number of commits reachable from HEAD since the
  // commit date's 00:00 UTC. HEAD itself always counts (N=1 at minimum),
  // so building the same commit twice — on the same day or a later one —
  // yields the same N.
  const commitLog = run(["log", `--since=${isoDate}T00:00:00Z`, "--oneline", "HEAD"]);
  const commitCount = commitLog === "" ? 0 : commitLog.split("\n").length;
  const build = `${dotDate}.${commitCount}`;
  const builtAt = new Date().toISOString();

  const lines = [
    `APP_RELEASE=${version}`,
    `APP_BUILD=${build}`,
    `APP_COMMIT=${commit}`,
    `APP_BUILT_AT=${builtAt}`,
    `VITE_APP_RELEASE=${version}`,
    `VITE_APP_BUILD=${build}`,
    `VITE_APP_COMMIT=${commit}`,
    `VITE_APP_BUILT_AT=${builtAt}`,
  ];

  for (const line of lines) {
    console.log(line);
  }
}

main();
