import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { createRef } from "react";
import Terminal, { type ChatLine } from "../../src/components/Terminal";
import KeyboardTerminal from "../../src/components/KeyboardTerminal";

const lines: ChatLine[] = [
  { id: "s1", role: "system", content: "BOOT OK" },
  { id: "u1", role: "user", content: "hello machine" },
  { id: "a1", role: "assistant", content: "GREETINGS, USER." },
];

test("Terminal renders the retro overlay, history and input", () => {
  const html = renderToStaticMarkup(
    <Terminal
      lines={lines}
      input="draft"
      onInput={() => {}}
      onSubmit={() => {}}
      busy={false}
      mode="cloud"
      caps
      shift={false}
      inputRef={createRef<HTMLInputElement>()}
    />,
  );
  assert.match(html, /RETROTERM \/\/ KEYS-9000/);
  assert.match(html, /BOOT OK/);
  assert.match(html, /hello machine/);
  assert.match(html, /GREETINGS, USER\./);
  assert.match(html, /ONLINE/);
  assert.match(html, /CAPS/);
  assert.match(html, /value="draft"/);
  assert.match(html, /aria-label="Type your message"/);
});

test("Terminal shows RX and a cursor while streaming", () => {
  const html = renderToStaticMarkup(
    <Terminal
      lines={lines}
      input=""
      onInput={() => {}}
      onSubmit={() => {}}
      busy
      mode="local"
      caps={false}
      shift={false}
      inputRef={createRef<HTMLInputElement>()}
    />,
  );
  assert.match(html, /RX/);
  assert.match(html, /class="cursor"/);
});

test("KeyboardTerminal server-renders the boot sequence", () => {
  const html = renderToStaticMarkup(<KeyboardTerminal />);
  assert.match(html, /RETROTERM BIOS v2\.6/);
  assert.match(html, /KEYS-9000 ONLINE/);
});