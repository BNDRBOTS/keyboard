import { spawn, type ChildProcess } from "node:child_process";
import { createServer, type Server } from "node:http";
import { once } from "node:events";
import net from "node:net";

export const ROOT = new URL("../../", import.meta.url).pathname;

export async function getFreePort(): Promise<number> {
  const server = net.createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No free port");
  const { port } = address;
  server.close();
  await once(server, "close");
  return port;
}

export async function waitFor(url: string, timeoutMs = 60_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
      lastError = new Error(`HTTP ${res.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}: ${String(lastError)}`);
}

export interface NextHandle {
  baseUrl: string;
  port: number;
  logs: () => string;
  stop: () => Promise<void>;
}

export async function startNextServer(
  env: Record<string, string>,
  port?: number,
): Promise<NextHandle> {
  const actualPort = port ?? (await getFreePort());
  const child: ChildProcess = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(actualPort)],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        NODE_ENV: "production",
        PORT: String(actualPort),
        ...env,
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let output = "";
  child.stdout?.on("data", (d) => (output += d));
  child.stderr?.on("data", (d) => (output += d));

  const baseUrl = `http://127.0.0.1:${actualPort}`;
  try {
    await waitFor(`${baseUrl}/api/health`);
  } catch (error) {
    child.kill("SIGKILL");
    throw new Error(`${String(error)}\nServer logs:\n${output}`);
  }

  return {
    baseUrl,
    port: actualPort,
    logs: () => output,
    stop: async () => {
      if (child.exitCode !== null || child.signalCode !== null) return;
      child.kill("SIGTERM");
      await Promise.race([
        once(child, "exit"),
        new Promise((r) => setTimeout(r, 10_000)),
      ]);
      if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    },
  };
}

export interface RecordedRequest {
  method: string;
  url: string;
  headers: Record<string, string | string[] | undefined>;
  body: {
    model?: string;
    stream?: boolean;
    messages?: Array<{ role: string; content: string }>;
    [key: string]: unknown;
  };
}

export interface MockOpenRouter {
  baseUrl: string;
  requests: RecordedRequest[];
  setMode: (mode: "ok" | "fail" | "empty" | "reasoning-once") => void;
  stop: () => Promise<void>;
}

export const MOCK_REPLY = "Hello from mock OpenRouter.";

export async function startMockOpenRouter(): Promise<MockOpenRouter> {
  const port = await getFreePort();
  let mode: "ok" | "fail" | "empty" | "reasoning-once" = "ok";
  let reasoningOnceUsed = false;
  const requests: RecordedRequest[] = [];

  const server: Server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", async () => {
      let body: RecordedRequest["body"] = {};
      try {
        body = JSON.parse(raw || "{}");
      } catch {
        body = {};
      }
      requests.push({
        method: req.method ?? "",
        url: req.url ?? "",
        headers: req.headers,
        body,
      });

      if (mode === "fail") {
        res.writeHead(500, { "Content-Type": "text/plain" });
        res.end("upstream down");
        return;
      }

      if (mode === "empty") {
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        res.end("data: [DONE]\n\n");
        return;
      }

      // Free routers sometimes pick a reasoning model that spends the whole
      // response budget thinking and emits no visible content. Reproduce that
      // once, then return a normal answer on the retry.
      if (mode === "reasoning-once" && !reasoningOnceUsed) {
        reasoningOnceUsed = true;
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        res.end(
          `data: ${JSON.stringify({ choices: [{ delta: { content: "", reasoning: "thinking..." } }] })}\n\n` +
            "data: [DONE]\n\n",
        );
        return;
      }

      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });
      res.write(": keep-alive\n\n");
      const parts = ["Hello", " from", " mock", " OpenRouter", "."];
      for (const part of parts) {
        const event = `data: ${JSON.stringify({ choices: [{ delta: { content: part } }] })}\n\n`;
        // Deliberately split SSE events across TCP writes to exercise the parser.
        const midpoint = Math.max(1, Math.floor(event.length / 2));
        res.write(event.slice(0, midpoint));
        await new Promise((r) => setTimeout(r, 3));
        res.write(event.slice(midpoint));
        await new Promise((r) => setTimeout(r, 3));
      }
      res.write("data: [DONE]\n\n");
      res.end();
    });
  });

  server.listen(port, "127.0.0.1");
  await once(server, "listening");

  return {
    baseUrl: `http://127.0.0.1:${port}/api/v1`,
    requests,
    setMode: (next) => {
      mode = next;
      if (next === "reasoning-once") reasoningOnceUsed = false;
    },
    stop: async () => {
      server.close();
      await once(server, "close");
    },
  };
}
