/**
 * @envi/version — build info reader.
 *
 * `git` is never a runtime source. All values come from environment
 * variables that CI injects at build/deploy time (`envi-version-stamp`
 * computes them once, in CI, before the build).
 */

export type BuildInfo = {
  /** "5.0" — MAJOR.MINOR from the consuming app's package.json version. */
  release: string;
  /** "2026.07.28.3" — build date + ordinal, or "dev" outside CI. */
  build: string;
  /** "f22af68" — short commit SHA, or "dev" outside CI. */
  commit: string;
  /** ISO 8601 build timestamp, or "dev" outside CI. */
  builtAt: string;
  /** Ready-to-render text, e.g. "5.0 (2026.07.28.3)" or "5.0 (dev)". */
  label: string;
};

export type EnvSource = Record<string, string | undefined>;

const BROWSER_KEYS = {
  release: "VITE_APP_RELEASE",
  build: "VITE_APP_BUILD",
  commit: "VITE_APP_COMMIT",
  builtAt: "VITE_APP_BUILT_AT",
} as const;

const SERVER_KEYS = {
  release: "APP_RELEASE",
  build: "APP_BUILD",
  commit: "APP_COMMIT",
  builtAt: "APP_BUILT_AT",
} as const;

function pick(source: EnvSource, browserKey: string, serverKey: string): string | undefined {
  return source[browserKey] ?? source[serverKey];
}

function defaultEnv(): EnvSource {
  return typeof process !== "undefined" && process.env ? process.env : {};
}

/**
 * Reads build info from environment variables (browser `VITE_APP_*` or
 * server `APP_*`, whichever is present). Missing build/commit/builtAt
 * (e.g. local dev, not built by CI) falls back to the "dev" sentinel —
 * the footer never pretends a local build is a real release.
 */
export function readBuildInfo(env?: EnvSource): BuildInfo {
  const source = env ?? defaultEnv();

  const release = pick(source, BROWSER_KEYS.release, SERVER_KEYS.release) ?? "dev";
  const build = pick(source, BROWSER_KEYS.build, SERVER_KEYS.build);
  const commit = pick(source, BROWSER_KEYS.commit, SERVER_KEYS.commit);
  const builtAt = pick(source, BROWSER_KEYS.builtAt, SERVER_KEYS.builtAt);

  if (!build || !commit || !builtAt) {
    return {
      release,
      build: "dev",
      commit: "dev",
      builtAt: "dev",
      label: `${release} (dev)`,
    };
  }

  return {
    release,
    build,
    commit,
    builtAt,
    label: `${release} (${build})`,
  };
}
