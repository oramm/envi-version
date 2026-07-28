const test = require("node:test");
const assert = require("node:assert/strict");
const { versionHandler } = require("../dist/server/version-handler.js");

test("versionHandler responds with JSON build info (express-style res.json)", () => {
  process.env.APP_RELEASE = "5.0";
  process.env.APP_BUILD = "2026.07.28.3";
  process.env.APP_COMMIT = "f22af68";
  process.env.APP_BUILT_AT = "2026-07-28T10:15:00.000Z";

  let sent;
  const res = {
    json(body) {
      sent = body;
      return res;
    },
  };

  versionHandler({}, res);

  assert.equal(sent.label, "5.0 (2026.07.28.3)");

  delete process.env.APP_RELEASE;
  delete process.env.APP_BUILD;
  delete process.env.APP_COMMIT;
  delete process.env.APP_BUILT_AT;
});
