import assert from "node:assert/strict";
import { test } from "node:test";
import { localReply } from "../../src/lib/localAi";

test("local persona answers greetings and is deterministic", () => {
  const first = localReply("hello");
  assert.match(first, /^GREETINGS, USER\./);
  assert.equal(localReply("hello"), first);
});

test("local persona covers help, jokes, time and questions", () => {
  assert.match(localReply("help"), /\/clear/);
  assert.match(localReply("tell me a joke"), /keyboard|UDP|binary|Space/i);
  assert.match(localReply("what time is it"), /GMT/);
  assert.match(localReply("what is the meaning of life?"), /offline/);
});

test("local persona never references the old OpenAI variable", () => {
  for (const input of ["hello", "who are you", "help", "tell me a joke", "what is this?"]) {
    assert.doesNotMatch(localReply(input), /OPENAI_API_KEY/);
  }
});

test("local persona handles empty and long input without throwing", () => {
  assert.equal(typeof localReply(""), "string");
  const long = "word ".repeat(2_000);
  const reply = localReply(long);
  assert.ok(reply.length > 0);
  assert.ok(reply.length < 400);
});
test("local persona answers in the selected language", () => {
  assert.match(localReply("hola", "es"), /^SALUDOS/);
  assert.match(localReply("bonjour", "fr"), /^SALUT/);
  assert.doesNotMatch(localReply("hola", "es"), /OPENROUTER|API_KEY|localhost/);
});
