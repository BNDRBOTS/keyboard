import { getOpenRouterConfig } from "@/lib/openrouter";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return Response.json({
    ok: true,
    mode: getOpenRouterConfig() ? "cloud" : "local",
  });
}