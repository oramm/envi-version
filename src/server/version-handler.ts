import { readBuildInfo } from "../build-info";

/**
 * Minimal structural types so this module has zero runtime dependency on
 * `express` — any framework whose (req, res) matches this shape works.
 */
type MinimalRequest = unknown;
type MinimalResponse = {
  json(body: unknown): unknown;
};

/**
 * Express-signature handler for `GET /api/version`. Mirrors the shape of
 * a typical `/api/health` handler in the consuming app.
 */
export function versionHandler(_req: MinimalRequest, res: MinimalResponse): void {
  res.json(readBuildInfo());
}
