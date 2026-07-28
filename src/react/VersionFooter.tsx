import * as React from "react";
import { readBuildInfo, type BuildInfo, type EnvSource } from "../build-info";

/**
 * Either a precomputed `info` (e.g. in tests) or an explicit `env` source
 * (e.g. `import.meta.env` in a Vite app) is required — there is no
 * argument-less default. `readBuildInfo()`'s own fallback only reads
 * `process.env`, which does not exist in a browser bundle; omitting both
 * props here used to silently render "<release> (dev)" on production
 * (the bug that shipped with FIDman's first push). Making `env` required
 * turns that into a compile error instead of a silent wrong answer.
 */
export type VersionFooterProps =
  | { info: BuildInfo; env?: never }
  | { info?: undefined; env: EnvSource };

/**
 * Discreet footer showing "wersja <release> (<build>)". Click copies the
 * full stamp (release, build, commit, builtAt) to the clipboard so a
 * tester can paste it into a ticket.
 */
export function VersionFooter(props: VersionFooterProps): React.ReactElement {
  if (props?.info === undefined && props?.env === undefined) {
    // Defense in depth for callers that bypass the type system (plain JS,
    // `as any`, spreading `{}`): fail loudly instead of silently reading
    // `process.env` (undefined in a browser bundle) and rendering "dev".
    throw new Error(
      "@envi/version/react: VersionFooter requires an explicit `env` prop " +
        "(e.g. env={import.meta.env}) or a precomputed `info` prop. " +
        "Omitting both would silently show a fake 'dev' version in the browser."
    );
  }
  const buildInfo = props.info ?? readBuildInfo(props.env);
  const [copied, setCopied] = React.useState(false);

  const handleClick = React.useCallback(() => {
    const stamp = [
      buildInfo.release,
      `build ${buildInfo.build}`,
      `commit ${buildInfo.commit}`,
      buildInfo.builtAt,
    ].join(" | ");

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard
        .writeText(stamp)
        .then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        })
        .catch(() => {
          /* clipboard permission denied — silently ignore, footer still shows the version */
        });
    }
  }, [buildInfo]);

  return (
    <button
      type="button"
      onClick={handleClick}
      title="Kliknij, aby skopiować pełny stempel wersji"
      style={{
        background: "none",
        border: "none",
        color: "#8a8a8a",
        fontSize: "12px",
        cursor: "pointer",
        padding: "4px 8px",
      }}
    >
      {copied ? "Skopiowano" : `wersja ${buildInfo.label}`}
    </button>
  );
}
