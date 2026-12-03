import assert from "node:assert/strict";
import { test } from "node:test";
import { KEYBOARD_WIDTH, KEYS } from "../../src/lib/keyboardLayout";

test("layout contains the full board with unique key codes", () => {
  assert.equal(KEYS.length, 58);
  assert.equal(new Set(KEYS.map((k) => k.code)).size, KEYS.length);
});

test("every row is exactly KEYBOARD_WIDTH units wide", () => {
  const rows = new Map<number, number>();
  for (const key of KEYS) {
    rows.set(key.z, (rows.get(key.z) ?? 0) + key.w);
    assert.ok(key.x - key.w / 2 >= -KEYBOARD_WIDTH / 2 - 1e-9);
    assert.ok(key.x + key.w / 2 <= KEYBOARD_WIDTH / 2 + 1e-9);
  }
  assert.deepEqual([...rows.values()], [15, 15, 15, 15, 15]);
});

test("character keys map to their physical KeyboardEvent.code", () => {
  for (const key of KEYS) {
    if (key.kind !== "char") continue;
    assert.ok(key.ch, `${key.code} must have an unshifted character`);
    if (/^[A-Z]$/.test(key.label)) {
      assert.equal(key.code, `Key${key.label}`);
      assert.equal(key.ch, key.label.toLowerCase());
      assert.equal(key.sh, key.label);
    }
    if (/^[0-9]$/.test(key.label)) {
      assert.equal(key.code, `Digit${key.label}`);
    }
  }
});