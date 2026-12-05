import { z } from "zod";
import desk from "../../../../config/desk.json";
import { publicRequest } from "../../../../src/compiler/http";
import { openDb } from "../../../../src/db";
import { now } from "../../../../src/lib/clock";

const input = z.object({
  resolution: z.enum(["note", "refund", "cancel", "compensate"]),
  note: z.string().trim().min(1),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (publicRequest(request)) return new Response(null, { status: 404 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { id } = await params;
  const db = openDb();
  try {
    const result = db
      .prepare(
        `
      UPDATE escalations
      SET status = 'resolved', resolved_at = ?, resolved_by = ?, resolution = ?, note = ?
      WHERE id = ? AND status = 'open'
    `,
      )
      .run(
        now().toISOString(),
        desk.operator,
        parsed.data.resolution,
        parsed.data.note,
        id,
      );
    return new Response(null, { status: result.changes ? 204 : 409 });
  } finally {
    db.close();
  }
}
