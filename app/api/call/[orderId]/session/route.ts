import config from "@/config/call.json";
import models from "@/config/models.json";
import { buildSession, callDetails } from "@/src/call/session";
import { openDb } from "@/src/db";
import { z } from "zod";

const secret = z.object({
  value: z.string().startsWith("ek_"),
  expires_at: z.number(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ orderId: string }> },
) {
  const unavailable = () =>
    Response.json({ reason: "rules only" }, { status: 503 });
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || process.env.REDAH_FAKE_MODEL === "1") return unavailable();
  const { orderId } = await context.params;
  const db = openDb();
  try {
    const { locale, available } = callDetails(
      db,
      orderId,
      new URL(request.url).searchParams.get("lang"),
    );
    if (!available)
      return Response.json({ reason: "no open question" }, { status: 404 });
    const session = buildSession(db, orderId, locale);
    const response = await fetch(config.secrets_url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        expires_after: { anchor: "created_at", seconds: config.secret_seconds },
        session,
      }),
      signal: AbortSignal.timeout(models.model_timeout_ms),
    });
    if (!response.ok) return unavailable();
    const result = secret.parse(await response.json());
    return Response.json(
      { value: result.value, expiresAt: result.expires_at, locale },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return unavailable();
  } finally {
    db.close();
  }
}
