import { answerCall } from "@/src/call/answer";
import { callDetails } from "@/src/call/session";
import { openDb } from "@/src/db";
import { z } from "zod";

const answer = z.object({
  heard: z.string().optional(),
  answer: z.string().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ orderId: string }> },
) {
  const input = answer.safeParse(await request.json().catch(() => null));
  if (!input.success)
    return Response.json({ reason: "invalid answer" }, { status: 400 });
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
    return Response.json(await answerCall(db, orderId, locale, input.data));
  } finally {
    db.close();
  }
}
