import { getOpenRouterConfig } from "@/lib/openrouter";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const config = getOpenRouterConfig();
  return Response.json({
    ok: true,
    mode: config ? "cloud" : "local",
    keyPresent: Boolean(config),
    model: config?.model ?? null,
  });
}