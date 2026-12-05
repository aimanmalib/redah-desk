import { z } from "zod";
import { publicRequest } from "../../../src/compiler/http";
import { openDb } from "../../../src/db";
import { now } from "../../../src/lib/clock";
import { normaliseBulletin } from "../../../src/signals/normaliser";
import { saveSignal, upsertRecords } from "../../../src/signals/store";

const input = z.object({
  text: z.string().trim().min(1),
  source: z.url().optional(),
});

export async function POST(request: Request) {
  if (publicRequest(request)) return new Response(null, { status: 404 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const text = parsed.data.text;
  const { signal, records } = await normaliseBulletin({
    text,
    source: parsed.data.source ?? "desk",
    pasted_at: now().toISOString(),
  });
  const db = openDb();
  try {
    db.transaction(() => {
      saveSignal(db, signal);
      upsertRecords(db, records);
    })();
    return Response.json({
      text,
      records,
      sourceId: signal.id,
      recorded: records.some(({ created_by }) => created_by === "recorded run"),
    });
  } finally {
    db.close();
  }
}
