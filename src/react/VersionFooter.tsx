import * as React from "react";
import { readBuildInfo, type BuildInfo, type EnvSource } from "../build-info";

export type VersionFooterProps = {
  /** Pass a precomputed BuildInfo to skip env reading (e.g. in tests). */
  info?: BuildInfo;
  /** Env source forwarded to readBuildInfo when `info` is not given. */
  env?: EnvSource;
};

/**
 * Discreet footer showing "wersja <release> (<build>)". Click copies the
 * full stamp (release, build, commit, builtAt) to the clipboard so a
 * tester can paste it into a ticket.
 */
export function VersionFooter({ info, env }: VersionFooterProps = {}): React.ReactElement {
  const buildInfo = info ?? readBuildInfo(env);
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
