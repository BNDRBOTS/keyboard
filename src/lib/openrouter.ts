// Server-side OpenRouter client.
// Docs: https://openrouter.ai/docs/quickstart
// Endpoint: POST {baseUrl}/chat/completions (OpenAI-compatible, SSE streaming).

export const OPENROUTER_DEFAULT_BASE_URL = "https://openrouter.ai/api/v1";
export const OPENROUTER_DEFAULT_MODEL = "openrouter/free";

export type ChatRole = "user" | "assistant" | "system";
export type ChatMsg = { role: ChatRole; content: string };

export interface OpenRouterConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  siteUrl?: string;
  appName?: string;
}

/**
 * Reads OpenRouter configuration from the environment.
 * Returns null when no API key is configured (local fallback mode).
 * No secrets or environment-specific values are hard-coded.
 */
export function getOpenRouterConfig(
  env: Record<string, string | undefined> = process.env,
): OpenRouterConfig | null {
  const apiKey = env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) return null;

  const baseUrl = (env.OPENROUTER_BASE_URL?.trim() || OPENROUTER_DEFAULT_BASE_URL).replace(/\/+$/, "");
  const model = env.OPENROUTER_MODEL?.trim() || OPENROUTER_DEFAULT_MODEL;
  const siteUrl = env.OPENROUTER_SITE_URL?.trim() || undefined;
  const appName = env.OPENROUTER_APP_NAME?.trim() || undefined;

  return { apiKey, baseUrl, model, siteUrl, appName };
}

/** Builds the documented OpenRouter request headers. */
export function buildOpenRouterHeaders(config: OpenRouterConfig): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${config.apiKey}`,
  };
  // Optional app-attribution headers (https://openrouter.ai/docs/app-attribution).
  if (config.siteUrl) headers["HTTP-Referer"] = config.siteUrl;
  if (config.appName) headers["X-OpenRouter-Title"] = config.appName;
  return headers;
}

/**
 * Parses an OpenAI-compatible SSE byte stream and yields text deltas.
 * Handles chunk boundaries, CRLF, keep-alive comments (":"), and [DONE].
 */
export async function* parseOpenRouterStream(
  body: ReadableStream<Uint8Array>,
  rawSink?: string[],
): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const raw of lines) {
        const line = raw.replace(/\r$/, "").trim();
        if (!line || line.startsWith(":")) continue; // keep-alive comment
        if (!line.startsWith("data:")) continue;

        const data = line.slice(5).trim();
        if (data === "[DONE]") return;
        if (rawSink && rawSink.length < 30) rawSink.push(data);

        let json: unknown;
        try {
          json = JSON.parse(data);
        } catch {
          continue; // ignore malformed keep-alive payloads
        }

        const payload = json as {
          error?: { message?: string };
          choices?: Array<{ delta?: { content?: unknown } }>;
        };
        if (payload.error) {
          throw new Error(payload.error.message || "OpenRouter stream error");
        }

        const content = payload.choices?.[0]?.delta?.content;
        if (typeof content === "string" && content) yield content;
      }
    }
    // Flush any final buffered line without a trailing newline.
    const tail = buffer.replace(/\r$/, "").trim();
    if (tail.startsWith("data:")) {
      const data = tail.slice(5).trim();
      if (data && data !== "[DONE]") {
        try {
          const json = JSON.parse(data) as {
            choices?: Array<{ delta?: { content?: unknown } }>;
          };
          const content = json.choices?.[0]?.delta?.content;
          if (typeof content === "string" && content) yield content;
        } catch {
          // ignore incomplete final event
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/** Streams a chat completion from OpenRouter. */
export async function* streamOpenRouterChat(
  config: OpenRouterConfig,
  messages: ChatMsg[],
  signal: AbortSignal,
  fetchImpl: typeof fetch = fetch,
  liveWeb = true,
): AsyncGenerator<string> {
  const body: Record<string, unknown> = {
    model: config.model,
    stream: true,
    temperature: 0.8,
    // Reasoning models spend this budget before visible text. Leave enough
    // room for both, and keep private chain-of-thought out of the terminal.
    max_tokens: 1200,
    reasoning: { effort: "minimal", exclude: true },
    messages,
  };

  // OpenRouter runs this server-side tool only when the model decides current
  // information is needed. Results arrive as grounded url_citation annotations
  // and the prompt requires real inline source links.
  if (liveWeb) {
    body.tools = [
      {
        type: "openrouter:web_search",
        parameters: { max_results: 3, max_uses: 2, max_total_results: 6 },
      },
    ];
  }

  const res = await fetchImpl(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    signal,
    headers: buildOpenRouterHeaders(config),
    body: JSON.stringify(body),
  });

  if (!res.ok || !res.body) {
    let detail = "";
    try {
      detail = (await res.text()).slice(0, 300);
    } catch {
      // ignore body read failure
    }
    throw new Error(`OpenRouter responded ${res.status}${detail ? `: ${detail}` : ""}`);
  }

  const raw: string[] = [];
  let yielded = false;
  for await (const chunk of parseOpenRouterStream(res.body, raw)) {
    yielded = true;
    yield chunk;
  }
  if (!yielded) {
    throw new Error(`OpenRouter returned no text. Raw events: ${raw.join(" | ").slice(0, 1200)}`);
  }
}