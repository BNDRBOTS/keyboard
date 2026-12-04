import { chromium, type BrowserContext, type Page } from "playwright-core";
import { localReply } from "../src/lib/localAi";

const BASE = "https://keyboard-production.up.railway.app";
const PROMPTS = [
  "hello",
  "what is the weather in Phoenix right now?",
  "tell me something raw and funny",
  "what time is it",
  "what is the meaning of life?",
  "explain why the sky is blue",
];

interface Sample {
  device: string;
  prompt: string;
  ms: number;
  apiStatus: number | null;
  apiBody: string;
  uiAnswer: string;
  exactLocal: boolean;
  containsLocal: boolean;
  assistantMessages: number;
  requestFailures: string[];
  pageErrors: string[];
}

async function dismissTour(page: Page) {
  const skip = page.getByRole("button", { name: "Skip" });
  if (await skip.isVisible().catch(() => false)) await skip.click();
}

async function clearChat(page: Page) {
  const input = page.locator('input[aria-label="Type your message"]');
  await input.fill("/clear");
  await input.press("Enter");
  await page.waitForTimeout(120);
}

async function ask(page: Page, device: string, prompt: string): Promise<Sample> {
  await clearChat(page);
  const requestFailures: string[] = [];
  const pageErrors: string[] = [];
  const onRequestFailed = (request: { url: () => string; failure: () => { errorText?: string } | null }) => {
    if (request.url().includes("/api/chat")) {
      requestFailures.push(request.failure()?.errorText ?? "unknown");
    }
  };
  const onPageError = (error: Error) => pageErrors.push(error.message);
  page.on("requestfailed", onRequestFailed);
  page.on("pageerror", onPageError);

  let apiStatus: number | null = null;
  let apiBody = "";
  const responsePromise = page
    .waitForResponse(
      (response) => response.url().endsWith("/api/chat") && response.request().method() === "POST",
      { timeout: 120_000 },
    )
    .then(async (response) => {
      apiStatus = response.status();
      apiBody = await response.text();
    })
    .catch(() => undefined);

  const input = page.locator('input[aria-label="Type your message"]');
  const started = Date.now();
  await input.fill(prompt);
  await input.press("Enter");
  await page
    .waitForFunction(
      () => document.querySelector("header")?.textContent?.includes("RX"),
      undefined,
      { timeout: 5_000 },
    )
    .catch(() => undefined);
  await page.waitForFunction(
    () => !document.querySelector("header")?.textContent?.includes("RX"),
    undefined,
    { timeout: 120_000 },
  );
  await responsePromise;
  await page.waitForTimeout(300);

  const history = await page.evaluate(() => {
    try {
      return JSON.parse(localStorage.getItem("retroterm-history-v1") ?? "[]") as Array<{
        role: string;
        content: string;
      }>;
    } catch {
      return [];
    }
  });
  const assistant = history.filter((line) => line.role === "assistant");
  const uiAnswer = assistant.at(-1)?.content ?? "";
  const expectedLocal = localReply(prompt, "en");

  page.off("requestfailed", onRequestFailed);
  page.off("pageerror", onPageError);

  return {
    device,
    prompt,
    ms: Date.now() - started,
    apiStatus,
    apiBody,
    uiAnswer,
    exactLocal: uiAnswer === expectedLocal,
    containsLocal: uiAnswer.includes(expectedLocal),
    assistantMessages: assistant.length,
    requestFailures,
    pageErrors,
  };
}

async function runDevice(
  browser: import("playwright-core").Browser,
  device: string,
  contextOptions: Parameters<BrowserContext["newPage"]>[0],
): Promise<Sample[]> {
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle", timeout: 120_000 });
  await dismissTour(page);
  const samples: Sample[] = [];
  for (const prompt of PROMPTS) samples.push(await ask(page, device, prompt));
  await context.close();
  return samples;
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  const desktop = await runDevice(browser, "desktop", {
    viewport: { width: 1280, height: 800 },
  });
  const mobile = await runDevice(browser, "mobile", {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  });
  const results = { desktop, mobile };
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
