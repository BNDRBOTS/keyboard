import assert from "node:assert/strict";
import { test } from "node:test";
import {
  OPENROUTER_DEFAULT_BASE_URL,
  OPENROUTER_DEFAULT_MODEL,
  buildOpenRouterHeaders,
  getOpenRouterConfig,
  parseOpenRouterStream,
  streamOpenRouterChat,
  type OpenRouterConfig,
} from "../../src/lib/openrouter";

const encoder = new TextEncoder();

function streamFrom(chunks: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

async function collect(iterable: AsyncGenerator<string>): Promise<string> {
  let out = "";
  for await (const chunk of iterable) out += chunk;
  return out;
}

test("getOpenRouterConfig returns null without an API key", () => {
  assert.equal(getOpenRouterConfig({}), null);
  assert.equal(getOpenRouterConfig({ OPENROUTER_API_KEY: "   " }), null);
});

test("getOpenRouterConfig uses documented OpenRouter defaults", () => {
  const config = getOpenRouterConfig({ OPENROUTER_API_KEY: "sk-or-test" });
  assert.deepEqual(config, {
    apiKey: "sk-or-test",
    baseUrl: OPENROUTER_DEFAULT_BASE_URL,
    model: OPENROUTER_DEFAULT_MODEL,
    siteUrl: undefined,
    appName: undefined,
  });
  assert.equal(config?.baseUrl, "https://openrouter.ai/api/v1");
});

test("getOpenRouterConfig honours explicit env values and trims slashes", () => {
  const config = getOpenRouterConfig({
    OPENROUTER_API_KEY: " sk-or-abc ",
    OPENROUTER_BASE_URL: "https://example.test/api/v1///",
    OPENROUTER_MODEL: "anthropic/claude-sonnet-4.5",
    OPENROUTER_SITE_URL: "https://retroterm.example",
    OPENROUTER_APP_NAME: "RETROTERM",
  });
  assert.deepEqual(config, {
    apiKey: "sk-or-abc",
    baseUrl: "https://example.test/api/v1",
    model: "anthropic/claude-sonnet-4.5",
    siteUrl: "https://retroterm.example",
    appName: "RETROTERM",
  });
});

test("buildOpenRouterHeaders includes bearer auth and optional attribution", () => {
  const base: OpenRouterConfig = {
    apiKey: "sk-or-secret",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openai/gpt-4o-mini",
  };
  assert.deepEqual(buildOpenRouterHeaders(base), {
    "Content-Type": "application/json",
    Authorization: "Bearer sk-or-secret",
  });
  assert.deepEqual(
    buildOpenRouterHeaders({
      ...base,
      siteUrl: "https://retroterm.example",
      appName: "RETROTERM",
    }),
    {
      "Content-Type": "application/json",
      Authorization: "Bearer sk-or-secret",
      "HTTP-Referer": "https://retroterm.example",
      "X-OpenRouter-Title": "RETROTERM",
    },
  );
});

test("SSE parser reassembles deltas split across arbitrary chunks", async () => {
  const stream = streamFrom([
    ": keep-alive comment\n\n",
    'data: {"choices":[{"delta":{"content":"Hel',
    'lo"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":" world"}}]}\r\n\r\n',
    "data: [DONE]\n\n",
    'data: {"choices":[{"delta":{"content":"ignored"}}]}\n\n',
  ]);
  assert.equal(await collect(parseOpenRouterStream(stream)), "Hello world");
});

test("SSE parser handles a final event without a trailing newline", async () => {
  const stream = streamFrom(['data: {"choices":[{"delta":{"content":"tail"}}]}']);
  assert.equal(await collect(parseOpenRouterStream(stream)), "tail");
});

test("SSE parser ignores malformed JSON and surfaces provider errors", async () => {
  const ok = streamFrom([
    "data: {not-json}\n",
    'data: {"choices":[{"delta":{"content":"ok"}}]}\n',
  ]);
  assert.equal(await collect(parseOpenRouterStream(ok)), "ok");

  const bad = streamFrom([
    'data: {"error":{"message":"upstream exploded"}}\n\n',
  ]);
  await assert.rejects(() => collect(parseOpenRouterStream(bad)), /upstream exploded/);
});

test("streamOpenRouterChat sends the documented request and streams text", async () => {
  const config: OpenRouterConfig = {
    apiKey: "sk-or-test",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openai/gpt-4o-mini",
    siteUrl: "https://retroterm.example",
    appName: "RETROTERM",
  };
  let capturedUrl = "";
  let capturedInit: RequestInit | undefined;

  const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(url);
    capturedInit = init;
    return new Response(
      streamFrom([
        'data: {"choices":[{"delta":{"content":"Hi"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":" there"}}]}\n\n',
        "data: [DONE]\n\n",
      ]),
      { status: 200, headers: { "Content-Type": "text/event-stream" } },
    );
  }) as typeof fetch;

  const messages = [
    { role: "system" as const, content: "be helpful" },
    { role: "user" as const, content: "hello" },
  ];
  const result = await collect(
    streamOpenRouterChat(config, messages, new AbortController().signal, fakeFetch),
  );

  assert.equal(result, "Hi there");
  assert.equal(capturedUrl, "https://openrouter.ai/api/v1/chat/completions");
  assert.equal(capturedInit?.method, "POST");
  const headers = capturedInit?.headers as Record<string, string>;
  assert.equal(headers.Authorization, "Bearer sk-or-test");
  assert.equal(headers["HTTP-Referer"], "https://retroterm.example");
  assert.equal(headers["X-OpenRouter-Title"], "RETROTERM");
  const body = JSON.parse(String(capturedInit?.body));
  assert.equal(body.model, "openai/gpt-4o-mini");
  assert.equal(body.stream, true);
  assert.equal(body.max_tokens, 1200);
  assert.deepEqual(body.reasoning, { effort: "minimal", exclude: true });
  assert.deepEqual(body.messages, messages);
  assert.deepEqual(body.tools, [
    {
      type: "openrouter:web_search",
      parameters: { max_results: 3, max_uses: 2, max_total_results: 6 },
    },
  ]);
});

test("live web can be disabled per request", async () => {
  let captured: Record<string, unknown> = {};
  const fakeFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    captured = JSON.parse(String(init?.body));
    return new Response(
      streamFrom([
        'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n',
        "data: [DONE]\n\n",
      ]),
      { status: 200 },
    );
  }) as typeof fetch;

  await collect(
    streamOpenRouterChat(
      {
        apiKey: "sk-or-test",
        baseUrl: "https://openrouter.ai/api/v1",
        model: "openai/gpt-4o-mini",
      },
      [{ role: "user", content: "hello" }],
      new AbortController().signal,
      fakeFetch,
      false,
    ),
  );
  assert.equal("tools" in captured, false);
});

test("streamOpenRouterChat throws a useful error on non-200", async () => {
  const fakeFetch = (async () =>
    new Response("nope", { status: 401 })) as unknown as typeof fetch;
  await assert.rejects(
    () =>
      collect(
        streamOpenRouterChat(
          {
            apiKey: "bad",
            baseUrl: "https://openrouter.ai/api/v1",
            model: "openai/gpt-4o-mini",
          },
          [{ role: "user", content: "hi" }],
          new AbortController().signal,
          fakeFetch,
        ),
      ),
    /OpenRouter responded 401: nope/,
  );
});