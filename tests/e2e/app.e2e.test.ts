import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdir } from "node:fs/promises";
import chromium, {
  inflate,
  setupLambdaEnvironment,
} from "@sparticuz/chromium";
import { chromium as playwrightChromium } from "playwright-core";
import {
  MOCK_REPLY,
  startMockOpenRouter,
  startNextServer,
  type MockOpenRouter,
  type NextHandle,
} from "../helpers/e2e";

let mock: MockOpenRouter;
let cloud: NextHandle;
let local: NextHandle;
let cloudEnv: Record<string, string>;

before(async () => {
  mock = await startMockOpenRouter();
  cloudEnv = {
    OPENROUTER_API_KEY: "sk-or-e2e",
    OPENROUTER_BASE_URL: mock.baseUrl,
    OPENROUTER_MODEL: "test/model",
    OPENROUTER_SITE_URL: "https://retroterm.example",
    OPENROUTER_APP_NAME: "RETROTERM-E2E",
    RATE_LIMIT_MAX: "1000",
  };
  cloud = await startNextServer(cloudEnv);
  local = await startNextServer({
    OPENROUTER_API_KEY: "",
    RATE_LIMIT_MAX: "1000",
  });
});

after(async () => {
  await Promise.allSettled([cloud?.stop(), local?.stop(), mock?.stop()]);
});

test("health endpoint and security headers", async () => {
  const res = await fetch(`${cloud.baseUrl}/api/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {
    ok: true,
    mode: "cloud",
    keyPresent: true,
    model: "test/model",
  });
  assert.equal(res.headers.get("x-frame-options"), "DENY");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.match(res.headers.get("permissions-policy") ?? "", /camera=\(\)/);
  assert.match(res.headers.get("strict-transport-security") ?? "", /max-age=31536000/);
  assert.equal(res.headers.get("x-powered-by"), null);
});

test("PWA manifest, icons and offline worker are served", async () => {
  const manifestRes = await fetch(`${cloud.baseUrl}/manifest.webmanifest`);
  assert.equal(manifestRes.status, 200);
  const manifest = (await manifestRes.json()) as {
    name: string;
    display: string;
    start_url: string;
    icons: Array<{ sizes: string }>;
  };
  assert.match(manifest.name, /KEYS-9000/);
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/");
  assert.ok(manifest.icons.some((icon) => icon.sizes === "192x192"));
  assert.ok(manifest.icons.some((icon) => icon.sizes === "512x512"));

  const worker = await fetch(`${cloud.baseUrl}/sw.js`);
  assert.equal(worker.status, 200);
  assert.match(await worker.text(), /retroterm-shell/);
  assert.equal((await fetch(`${cloud.baseUrl}/icons/icon-512.png`)).status, 200);
});

test("home page server-renders the terminal shell", async () => {
  const res = await fetch(`${cloud.baseUrl}/`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /RETROTERM BIOS v2\.6/);
  assert.match(html, /KEYS-9000 ONLINE/);
  assert.match(html, /aria-label="AI chat terminal"/);
});

test("chat API is stateless and reports only the configured mode", async () => {
  const res = await fetch(`${cloud.baseUrl}/api/chat`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { mode: "cloud" });

  const localRes = await fetch(`${local.baseUrl}/api/chat`);
  assert.deepEqual(await localRes.json(), { mode: "local" });
});

test("chat API rejects malformed input", async () => {
  const badJson = await fetch(`${cloud.baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{",
  });
  assert.equal(badJson.status, 400);

  const empty = await fetch(`${cloud.baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "   " }),
  });
  assert.equal(empty.status, 400);

  const tooLong = await fetch(`${cloud.baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "a".repeat(2_001) }),
  });
  assert.equal(tooLong.status, 400);

  const huge = await fetch(`${cloud.baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "a".repeat(130_000) }),
  });
  assert.equal(huge.status, 413);
});

test("cloud chat streams through OpenRouter with the documented request", async () => {
  const res = await fetch(`${cloud.baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Say hello" }),
  });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /text\/plain/);
  assert.equal(res.headers.get("x-accel-buffering"), "no");
  assert.equal(await res.text(), MOCK_REPLY);

  const request = mock.requests.at(-1);
  assert.ok(request, "mock OpenRouter received a request");
  assert.equal(request.method, "POST");
  assert.equal(request.url, "/api/v1/chat/completions");
  assert.equal(request.headers.authorization, "Bearer sk-or-e2e");
  assert.equal(request.headers["http-referer"], "https://retroterm.example");
  assert.equal(request.headers["x-openrouter-title"], "RETROTERM-E2E");
  assert.equal(request.body.model, "test/model");
  assert.equal(request.body.stream, true);
  assert.deepEqual(request.body.tools, [
    {
      type: "openrouter:web_search",
      parameters: { max_results: 3, max_uses: 2, max_total_results: 6 },
    },
  ]);
  assert.equal(request.body.messages?.length, 2);
  assert.match(request.body.messages?.[0]?.content ?? "", /KEYS-9000/);
  assert.match(request.body.messages?.[0]?.content ?? "", /real citations inline/);
  assert.deepEqual(request.body.messages?.at(-1), { role: "user", content: "Say hello" });
});

test("language and live-web choices are routed to the model", async () => {
  const res = await fetch(`${cloud.baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "hola", language: "es", web: false }),
  });
  assert.equal(res.status, 200);
  await res.text();
  const request = mock.requests.at(-1);
  assert.match(request?.body.messages?.[0]?.content ?? "", /Spanish/);
  assert.equal("tools" in (request?.body ?? {}), false);
});

test("an empty cloud stream still produces a real local answer", async () => {
  mock.setMode("empty");
  const before = mock.requests.length;
  try {
    const res = await fetch(`${cloud.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "hello" }),
    });
    assert.equal(res.status, 200);
    const answer = await res.text();
    assert.match(answer, /^GREETINGS, USER\./);
    assert.doesNotMatch(answer, /no response/i);
    assert.equal(mock.requests.length - before, 2, "empty cloud answers are retried once");
  } finally {
    mock.setMode("ok");
  }
});

test("a reasoning-only first attempt retries to one cloud answer, not a fallback", async () => {
  mock.setMode("reasoning-once");
  const before = mock.requests.length;
  try {
    const res = await fetch(`${cloud.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "hello" }),
    });
    assert.equal(res.status, 200);
    const answer = await res.text();
    assert.equal(answer, MOCK_REPLY);
    assert.doesNotMatch(answer, /offline|local mode|Message received|no response/i);
    assert.equal(mock.requests.length - before, 2, "empty reasoning response is retried");
  } finally {
    mock.setMode("ok");
  }
});

test("client-supplied local history is used as model context", async () => {
  const res = await fetch(`${cloud.baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: "follow up",
      history: [
        { role: "user", content: "earlier question" },
        { role: "assistant", content: "prior answer" },
        { role: "system", content: "must be ignored" },
      ],
    }),
  });
  assert.equal(res.status, 200);
  await res.text();

  const request = mock.requests.at(-1);
  assert.deepEqual(request?.body.messages?.slice(1), [
    { role: "user", content: "earlier question" },
    { role: "assistant", content: "prior answer" },
    { role: "user", content: "follow up" },
  ]);
});

test("cloud failures fall back to the local persona", async () => {
  mock.setMode("fail");
  try {
    const res = await fetch(`${cloud.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "hello" }),
    });
    assert.equal(res.status, 200);
    assert.match(await res.text(), /^GREETINGS, USER\./);
  } finally {
    mock.setMode("ok");
  }
});

test("local-only mode works without an OpenRouter key", async () => {
  const res = await fetch(`${local.baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "hello" }),
  });
  assert.equal(res.status, 200);
  assert.match(await res.text(), /^GREETINGS, USER\./);
});

test("rate limiting returns 429 with Retry-After", async () => {
  const limited = await startNextServer({ ...cloudEnv, RATE_LIMIT_MAX: "2" });
  try {
    const send = () =>
      fetch(`${limited.baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "hi" }),
      });

    const first = await send();
    assert.equal(first.status, 200);
    await first.text();
    const second = await send();
    assert.equal(second.status, 200);
    await second.text();
    const third = await send();
    assert.equal(third.status, 429);
    assert.ok(Number(third.headers.get("retry-after")) >= 1);
    const payload = (await third.json()) as { error: string };
    assert.match(payload.error, /Too many requests/);
  } finally {
    await limited.stop();
  }
});

test("real Chromium renders 3D, chats, persists locally, and clears", async () => {
  await mkdir("test-results", { recursive: true });
  await inflate("node_modules/@sparticuz/chromium/bin/al2023.tar.br");
  setupLambdaEnvironment("/tmp/al2023/lib");
  const browser = await playwrightChromium.launch({
    args: chromium.args,
    executablePath: await chromium.executablePath(),
    headless: true,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto(cloud.baseUrl, { waitUntil: "networkidle" });
    await page.waitForSelector("canvas", { timeout: 30_000 });
    const skipTour = page.getByRole("button", { name: "Skip" });
    if (await skipTour.isVisible()) await skipTour.click();

    const terminalText = await page
      .locator('section[aria-label="AI chat terminal"]')
      .innerText();
    assert.match(terminalText, /RETROTERM BIOS v2\.6/);

    const webgl = await page.evaluate(() => {
      const canvas = document.querySelector("canvas");
      if (!canvas) return false;
      return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
    });
    assert.equal(webgl, true, "canvas has a live WebGL context");

    const input = page.locator('input[aria-label="Type your message"]');
    mock.setMode("reasoning-once");
    await input.fill("hello");
    await input.press("Enter");
    await page.waitForFunction(
      (expected) => document.body.innerText.includes(expected),
      MOCK_REPLY,
      { timeout: 30_000 },
    );
    const logText = await page.locator('[role="log"]').innerText();
    assert.match(logText, /> hello/);
    assert.match(logText, /Hello from mock OpenRouter\./);
    assert.equal(logText.match(/Hello from mock OpenRouter\./g)?.length, 1);
    assert.doesNotMatch(logText, /offline|local mode|no response/i);
    mock.setMode("ok");

    // Browser-only persistence: a full reload restores the conversation.
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(
      (expected) => document.body.innerText.includes(expected),
      MOCK_REPLY,
      { timeout: 30_000 },
    );
    const restored = await page.locator('[role="log"]').innerText();
    assert.match(restored, /> hello/);
    assert.match(restored, /Hello from mock OpenRouter\./);

    const stored = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("retroterm-history-v1") ?? "[]"),
    );
    assert.deepEqual(
      stored.map((line: { role: string; content: string }) => [line.role, line.content]),
      [
        ["user", "hello"],
        ["assistant", MOCK_REPLY],
      ],
    );

    // Installed app shell: after the worker takes control, a reload works with
    // the network completely offline.
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.context().setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector('section[aria-label="AI chat terminal"]');
    assert.match(await page.locator("body").innerText(), /RETROTERM BIOS/);
    await page.context().setOffline(false);

    // /clear wipes both the screen and localStorage.
    await input.fill("/clear");
    await input.press("Enter");
    await page.waitForFunction(
      () => !document.body.innerText.includes("Hello from mock OpenRouter."),
      undefined,
      { timeout: 10_000 },
    );
    const cleared = await page.evaluate(() => localStorage.getItem("retroterm-history-v1"));
    assert.equal(cleared, null);

    // Physical keyboard path: the global keydown handler focuses the input.
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur();
    });
    await page.keyboard.press("a");
    await page.waitForTimeout(150);
    assert.equal(await input.inputValue(), "a");

    // Pointer path: click the 3D canvas until a modelled key changes the input.
    await input.fill("");
    const canvas = page.locator("canvas");
    const box = await canvas.boundingBox();
    assert.ok(box, "canvas has a bounding box");
    let clickedKey = false;
    outer: for (let y = box.y + box.height * 0.55; y < box.y + box.height * 0.95; y += 30) {
      for (let x = box.x + box.width * 0.15; x < box.x + box.width * 0.85; x += 30) {
        await page.mouse.click(x, y);
        await page.waitForTimeout(35);
        if ((await input.inputValue()) !== "") {
          clickedKey = true;
          break outer;
        }
      }
    }
    assert.equal(clickedKey, true, "clicking a 3D key typed into the terminal");

    await page.screenshot({ path: "test-results/home.png", fullPage: true });
    assert.deepEqual(pageErrors, []);
  } finally {
    await browser.close();
  }
});

test("mobile settings are bounded, usable and enforce their choices", async () => {
  await inflate("node_modules/@sparticuz/chromium/bin/al2023.tar.br");
  setupLambdaEnvironment("/tmp/al2023/lib");
  const browser = await playwrightChromium.launch({
    args: chromium.args,
    executablePath: await chromium.executablePath(),
    headless: true,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    await page.goto(cloud.baseUrl, { waitUntil: "networkidle" });
    const skip = page.getByRole("button", { name: "Skip" });
    if (await skip.isVisible()) await skip.click();

    const noHorizontalOverflow = async () =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth <= window.innerWidth &&
          document.body.scrollWidth <= window.innerWidth,
      );
    assert.equal(await noHorizontalOverflow(), true);

    await page.getByRole("button", { name: "SETTINGS" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    const box = await dialog.boundingBox();
    assert.ok(box);
    assert.ok(box.x >= 0 && box.y >= 0);
    assert.ok(box.x + box.width <= 390 && box.y + box.height <= 844);
    assert.equal(await noHorizontalOverflow(), true);

    await dialog.getByRole("radio", { name: /Do not save/ }).click();
    await dialog.getByRole("switch", { name: "Remember the conversation" }).click();
    await dialog.getByRole("switch", { name: "Live web answers" }).click();
    await dialog.locator("#language-select").selectOption("es");
    await page.getByRole("button", { name: "Listo" }).click();

    await page.waitForFunction(() => document.documentElement.lang === "es");
    assert.equal(await page.locator("html").getAttribute("lang"), "es");
    const input = page.locator('input[aria-label="Type your message"]');
    assert.match((await input.getAttribute("placeholder")) ?? "", /escribe/);

    const before = mock.requests.length;
    await input.fill("hola");
    await input.press("Enter");
    await page.waitForFunction(
      (expected) => document.body.innerText.includes(expected),
      MOCK_REPLY,
    );
    const request = mock.requests.at(-1);
    assert.ok(mock.requests.length > before);
    assert.match(request?.body.messages?.[0]?.content ?? "", /Spanish/);
    assert.equal("tools" in (request?.body ?? {}), false);
    assert.deepEqual(request?.body.messages?.slice(1), [{ role: "user", content: "hola" }]);
    assert.equal(
      await page.evaluate(() => localStorage.getItem("retroterm-history-v1")),
      null,
    );

    await page.reload({ waitUntil: "networkidle" });
    assert.doesNotMatch(await page.locator('[role="log"]').innerText(), /> hola/);

    await page.getByRole("button", { name: "AJUSTES" }).click();
    await page.getByRole("button", { name: "Ver otra vez" }).click();
    assert.equal(await page.getByRole("dialog", { name: "VISITA RÁPIDA" }).isVisible(), true);
    assert.equal(await noHorizontalOverflow(), true);

    // Narrow-phone pass: every primary surface stays inside a 320px viewport.
    await page.getByRole("button", { name: "Saltar" }).click();
    await page.setViewportSize({ width: 320, height: 700 });
    await page.getByRole("button", { name: "AJUSTES" }).click();
    const narrowDialog = page.getByRole("dialog");
    await narrowDialog.waitFor();
    const narrowBox = await narrowDialog.boundingBox();
    assert.ok(narrowBox);
    assert.ok(narrowBox.x >= 0 && narrowBox.y >= 0);
    assert.ok(narrowBox.x + narrowBox.width <= 320);
    assert.ok(narrowBox.y + narrowBox.height <= 700);
    assert.equal(await noHorizontalOverflow(), true);
  } finally {
    await browser.close();
  }
});
