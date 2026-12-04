import { localReply } from "@/lib/localAi";
import { isLanguage, type Language } from "@/lib/i18n";
import { buildSystemPrompt } from "@/lib/prompts";
import {
  getOpenRouterConfig,
  streamOpenRouterChat,
  type ChatMsg,
} from "@/lib/openrouter";
import { rateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_MESSAGE = 2_000;
const MAX_BODY_BYTES = 128_000;
const MAX_HISTORY = 16;
const MAX_HISTORY_CONTENT = 4_000;

function clientKey(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim();
  return ip || "local";
}

function tooManyRequests(retryAfterSeconds: number) {
  return Response.json(
    { error: "Too many requests. Slow down and try again shortly." },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
        "Cache-Control": "no-store",
      },
    },
  );
}

/** Validates the client-supplied context. Nothing is stored server-side. */
function sanitizeHistory(value: unknown): ChatMsg[] {
  if (!Array.isArray(value)) return [];
  const out: ChatMsg[] = [];
  for (const item of value.slice(-MAX_HISTORY)) {
    if (!item || typeof item !== "object") continue;
    const { role, content } = item as Record<string, unknown>;
    if (role !== "user" && role !== "assistant") continue;
    if (typeof content !== "string") continue;
    const trimmed = content.trim();
    if (!trimmed) continue;
    out.push({ role, content: trimmed.slice(0, MAX_HISTORY_CONTENT) });
  }
  return out;
}

export async function GET() {
  return Response.json({ mode: getOpenRouterConfig() ? "cloud" : "local" });
}

export async function POST(req: Request) {
  const contentLength = Number.parseInt(req.headers.get("content-length") ?? "", 10);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return Response.json({ error: "Request body too large" }, { status: 413 });
  }

  let body: { message?: unknown; history?: unknown; language?: unknown; web?: unknown; debug?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message || message.length > MAX_MESSAGE) {
    return Response.json({ error: "Message must be 1-2000 characters" }, { status: 400 });
  }
  const language: Language = isLanguage(body.language) ? body.language : "en";
  const liveWeb = body.web !== false;

  const limit = rateLimit(`chat:${clientKey(req)}`);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSeconds);

  const history = sanitizeHistory(body.history);
  const messagesForModel: ChatMsg[] = [
    { role: "system", content: buildSystemPrompt(language) },
    ...history,
    { role: "user", content: message },
  ];

  const config = getOpenRouterConfig();
  const abort = new AbortController();
  let closed = false;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      const emit = (text: string) => {
        if (closed) return;
        full += text;
        controller.enqueue(encoder.encode(text));
      };

      let failure = "";
      if (config) {
        // Free routing can select a reasoning model that spends its whole
        // output budget thinking. Retry an empty answer once; the free router
        // may select a different model, and the larger budget gives reasoning
        // models room to produce visible text.
        for (let attempt = 1; attempt <= 2 && !full.trim(); attempt++) {
          try {
            for await (const chunk of streamOpenRouterChat(
              config,
              messagesForModel,
              abort.signal,
              fetch,
              liveWeb,
            )) {
              emit(chunk);
            }
            if (!full.trim()) failure += `attempt ${attempt}: empty text; `;
          } catch (err) {
            console.error("OpenRouter request failed", err);
            failure += `attempt ${attempt}: ${err instanceof Error ? err.message : String(err)}; `;
            // Never duplicate a partially streamed answer.
            if (full.trim()) break;
          }
        }
      }

      const usedLocal = !config || !full.trim();
      if (usedLocal) {
        const reply = localReply(message, language);
        for (const ch of reply) {
          if (closed) break;
          emit(ch);
          await new Promise((r) => setTimeout(r, ch === " " ? 22 : 14));
        }
        if (body.debug === true) {
          emit(`\n\n[[DEBUG source=local reason=${failure || "no OpenRouter key"}]]`);
        }
      } else if (body.debug === true) {
        emit("\n\n[[DEBUG source=cloud]]");
      }

      if (!closed) {
        closed = true;
        controller.close();
      }
    },
    cancel() {
      closed = true;
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}