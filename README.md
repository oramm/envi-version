# @envi/version

Shared build/version info for ENVI apps. One library, four entry points:

```text
@envi/version          -> readBuildInfo(env?): BuildInfo   (zero dependencies)
@envi/version/react    -> <VersionFooter />                (peer: react >=18, optional)
@envi/version/server   -> versionHandler(req, res)         (zero dependencies, express signature)
bin: envi-version-stamp -> prints build env vars            (CLI, run in CI before the build)
```

Numbering scheme: `MAJOR.MINOR (YYYY.MM.DD.N)`, e.g. `5.0 (2026.07.28.3)`. `MAJOR.MINOR` is set
by hand in the consuming app's root `package.json` `version`. `YYYY.MM.DD.N` is computed by
`envi-version-stamp` in CI: build date (UTC) and the number of commits on the branch since that
day started — the same commit built twice yields the same number. Locally (no CI), the footer
shows `<release> (dev)` — it never pretends a local build is a release.

**`git` is never a runtime source.** Docker images typically don't ship `.git`
(`.dockerignore`), so `readBuildInfo` only ever reads environment variables:
`VITE_APP_*` in the browser bundle, `APP_*` in the server process. Only the `envi-version-stamp`
CLI touches git, and only in CI, before the build.

## `BuildInfo`

```ts
type BuildInfo = {
    release: string;   // "5.0"           from package.json version (MAJOR.MINOR)
    build: string;     // "2026.07.28.3"  or "dev"
    commit: string;    // "f22af68"       or "dev"
    builtAt: string;   // ISO 8601        or "dev"
    label: string;     // "5.0 (2026.07.28.3)" — ready-to-render text
};
```

## Install

```bash
npm i github:oramm/envi-version#v1.0.0
```

`npm install` runs this package's `prepare` script (`tsc`), so `dist/` is built at install time —
the repo does not commit compiled output.

---

## Wiring recipe — copy this exactly for each system

Assumes a monorepo with npm workspaces, a Vite-built web app (e.g. `apps/web`), an Express API
(e.g. `apps/api`), and a GitHub Actions deploy workflow. Replace the example paths with your
system's actual workspace names.

### 1. Set the release number

In the **root** `package.json` of the system:

```json
{
  "version": "5.0.0"
}
```

`package.json` `version` must stay valid semver (`5.0.0`, not `5.0`) — the library shortens it to
`MAJOR.MINOR` internally for the label shown to users, so the file itself never needs a hand-rolled
short form.

Bump `MINOR` when a user-visible feature ships; bump `MAJOR` only on an owner decision. There is
no `PATCH` — the build number covers that.

### 2. Install the package

```bash
npm i github:oramm/envi-version#v1.0.0 --workspace=apps/web --workspace=apps/api
```

(Adjust `--workspace` flags to wherever the footer and the API handler actually live.)

### 3. CI: full history + stamp step, before the build

In `.github/workflows/deploy.yml`:

```yaml
steps:
  - uses: actions/checkout@v4
    with:
      fetch-depth: 0   # envi-version-stamp needs full history to count today's commits

  - name: Stamp version
    id: version
    run: npx envi-version-stamp | tee -a "$GITHUB_ENV"
    # envi-version-stamp exits non-zero on a shallow checkout instead of
    # silently printing a wrong build number — fetch-depth: 0 above is required.

  - name: Build web
    run: npm run build --workspace=apps/web
    env:
      VITE_APP_RELEASE: ${{ env.VITE_APP_RELEASE }}
      VITE_APP_BUILD: ${{ env.VITE_APP_BUILD }}
      VITE_APP_COMMIT: ${{ env.VITE_APP_COMMIT }}
      VITE_APP_BUILT_AT: ${{ env.VITE_APP_BUILT_AT }}
```

`envi-version-stamp` reads `package.json` `version` in the current working directory and `git`
history, and prints both `APP_*` and `VITE_APP_*` lines (`KEY=value`, one per line) — pipe them
into `$GITHUB_ENV` so later steps can use them.

### 4. Pass `APP_*` to the API container

The API image has no `.git` (excluded via `.dockerignore`), so it cannot compute its own version.
Pass the `APP_*` values captured in step 3 as container env vars at deploy time, e.g. in
`docker-compose.prod.yml` or the deploy script:

```yaml
services:
  api:
    environment:
      APP_RELEASE: ${APP_RELEASE}
      APP_BUILD: ${APP_BUILD}
      APP_COMMIT: ${APP_COMMIT}
      APP_BUILT_AT: ${APP_BUILT_AT}
```

Make sure the deploy step exports these (e.g. write them to a `.env` file consumed by
`docker compose`, or forward them as `-e` flags) so the same values that got baked into the web
bundle also land in the running API container — the footer and `/api/version` must agree.

### 5. Footer in the web layout

In the app shell component (e.g. `apps/web/src/components/AppShell.tsx`):

```tsx
import { VersionFooter } from "@envi/version/react";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      {children}
      <VersionFooter env={import.meta.env} />
    </div>
  );
}
```

`env` is required — there is no argument-less default. In a Vite app pass `import.meta.env`; in a
Node/server context pass `process.env`. Omitting it used to silently render a fake "dev" version in
the browser, because the library's own fallback only reads `process.env`, which does not exist in a
Vite bundle.

### Consumer tsconfig for subpath imports

To import the `@envi/version/server` and `@envi/version/react` subpaths, the consuming project's
`tsconfig.json` needs `"moduleResolution": "bundler"` or `"nodenext"`. The legacy `"node"`
resolution does not understand the `exports` field and reports the subpath as unresolved.

### 6. `/api/version` in the API

Next to the existing `/api/health` route (e.g. `apps/api/src/app.ts`):

```ts
import { versionHandler } from "@envi/version/server";

app.get("/api/version", versionHandler);
```

### 7. Verify after deploy

- `GET /api/version` returns the expected `commit`.
- The footer's copied stamp shows the same `commit`.
- That `commit` matches `git rev-parse --short origin/main`.

---

## Local development

```bash
npm install
npm test    # node --test, plain assert, no test framework
npm run build   # tsc -> dist/
```

`envi-version-stamp` run locally (outside CI) still works as long as the repo is a full clone —
it prints the same env-var lines to stdout. On a shallow clone (`git clone --depth 1 ...`) it
exits with a non-zero code and an explanation instead of guessing.
