import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { messages } from "@/db/schema";
import { localReply } from "@/lib/localAi";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SESSION_RE = /^[A-Za-z0-9_-]{8,64}$/;
const MAX_MESSAGE = 2000;

const SYSTEM_PROMPT =
  "You are KEYS-9000, a witty, helpful AI assistant living inside a retro CRT terminal that sits on top of a 3D keyboard. " +
  "Reply in plain text only (no markdown, no code fences, no emojis). Keep answers concise (under 120 words) with a light, nostalgic 1980s computer flavour. " +
  "Be genuinely useful first, charming second.";

type ChatMsg = { role: "user" | "assistant" | "system"; content: string };

function hasCloudKey() {
  return Boolean(process.env.OPENAI_API_KEY);
}

async function* openAiStream(history: ChatMsg[], signal: AbortSignal): AsyncGenerator<string> {
  const base = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      stream: true,
      temperature: 0.8,
      max_tokens: 400,
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...history],
    }),
  });
  if (!res.ok || !res.body) throw new Error(`Upstream responded ${res.status}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const raw of lines) {
      const line = raw.trim();
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const json = JSON.parse(data);
        const delta: string | undefined = json?.choices?.[0]?.delta?.content;
        if (delta) yield delta;
      } catch {
        // ignore malformed keep-alive lines
      }
    }
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function GET(req: Request) {
  const sessionId = new URL(req.url).searchParams.get("sessionId") ?? "";
  const mode = hasCloudKey() ? "cloud" : "local";
  if (!SESSION_RE.test(sessionId)) {
    return Response.json({ error: "Invalid session" }, { status: 400 });
  }
  try {
    const rows = await getDb()
      .select()
      .from(messages)
      .where(eq(messages.sessionId, sessionId))
      .orderBy(desc(messages.id))
      .limit(50);
    return Response.json({
      mode,
      messages: rows
        .reverse()
        .map((r) => ({ id: `db-${r.id}`, role: r.role, content: r.content })),
    });
  } catch (err) {
    console.error("history load failed", err);
    return Response.json({ mode, messages: [] });
  }
}

export async function DELETE(req: Request) {
  const sessionId = new URL(req.url).searchParams.get("sessionId") ?? "";
  if (!SESSION_RE.test(sessionId)) {
    return Response.json({ error: "Invalid session" }, { status: 400 });
  }
  try {
    await getDb().delete(messages).where(eq(messages.sessionId, sessionId));
  } catch (err) {
    console.error("history clear failed", err);
    return Response.json({ error: "Could not clear history" }, { status: 500 });
  }
  return Response.json({ ok: true });
}

export async function POST(req: Request) {
  let body: { sessionId?: unknown; message?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!SESSION_RE.test(sessionId)) {
    return Response.json({ error: "Invalid session" }, { status: 400 });
  }
  if (!message || message.length > MAX_MESSAGE) {
    return Response.json({ error: "Message must be 1-2000 characters" }, { status: 400 });
  }

  // Load context, then persist the user message.
  let history: ChatMsg[] = [];
  try {
    const rows = await getDb()
      .select()
      .from(messages)
      .where(eq(messages.sessionId, sessionId))
      .orderBy(desc(messages.id))
      .limit(16);
    history = rows
      .reverse()
      .filter((r) => r.role === "user" || r.role === "assistant")
      .map((r) => ({ role: r.role as "user" | "assistant", content: r.content }));
    await getDb().insert(messages).values({ sessionId, role: "user", content: message });
  } catch (err) {
    console.error("persist user message failed", err);
  }
  history.push({ role: "user", content: message });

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

      let usedLocal = !hasCloudKey();
      if (!usedLocal) {
        try {
          for await (const chunk of openAiStream(history, abort.signal)) emit(chunk);
        } catch (err) {
          console.error("cloud model failed", err);
          if (!full) usedLocal = true;
        }
      }
      if (usedLocal) {
        const reply = localReply(message);
        for (const ch of reply) {
          if (closed) break;
          emit(ch);
          await sleep(ch === " " ? 22 : 14);
        }
      }

      if (full) {
        try {
          await getDb().insert(messages).values({ sessionId, role: "assistant", content: full });
        } catch (err) {
          console.error("persist assistant message failed", err);
        }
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
