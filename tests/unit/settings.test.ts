import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../../src/lib/settings";
import { buildSystemPrompt } from "../../src/lib/prompts";
import { getCopy, LANGUAGES } from "../../src/lib/i18n";

test("settings sanitization keeps valid choices and rejects malformed data", () => {
  assert.deepEqual(
    sanitizeSettings({ language: "es", memory: "session", context: false, liveWeb: false }),
    { language: "es", memory: "session", context: false, liveWeb: false },
  );
  assert.deepEqual(sanitizeSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(
    sanitizeSettings({ language: "de", memory: "forever", context: "yes", liveWeb: 1 }),
    DEFAULT_SETTINGS,
  );
});

test("every language has complete user-facing copy", () => {
  for (const { id } of LANGUAGES) {
    const copy = getCopy(id);
    assert.ok(copy.bootReady.length > 0);
    assert.ok(copy.settingsTitle.length > 0);
    assert.equal(copy.tourTitles.length, 3);
    assert.equal(copy.tourBodies.length, 3);
  }
});

test("system prompt carries voice, grounding, language and no-padding rules", () => {
  const english = buildSystemPrompt("en");
  assert.match(english, /raw, quick, playful/);
  assert.match(english, /Never cruel/);
  assert.match(english, /real citations inline/);
  assert.match(english, /generic warnings\/disclaimers/);
  assert.match(english, /zero developer jargon/);
  assert.match(buildSystemPrompt("es"), /Spanish/);
  assert.match(buildSystemPrompt("fr"), /French/);
});
