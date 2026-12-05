import { z } from "zod";
import {
  handleReply,
  renderMessage,
  threadFor,
  UnknownOrderError,
} from "../../../../src/chat/thread";
import { openDb } from "../../../../src/db";
import { orderById } from "../../../../src/orders/queries";

type Context = { params: Promise<{ orderId: string }> };
const bodySchema = z.object({ text: z.string() });

export async function GET(_request: Request, { params }: Context) {
  const { orderId } = await params;
  const db = openDb();
  try {
    if (!orderById(db, orderId)) return new Response(null, { status: 404 });
    const messages = threadFor(db, orderId).map((message) => ({
      id: message.id,
      at: message.at,
      direction: message.direction,
      locale: message.locale,
      kind: message.kind,
      template_id: message.template_id,
      display_text: renderMessage(message),
    }));
    return Response.json({ messages });
  } finally {
    db.close();
  }
}

export async function POST(request: Request, { params }: Context) {
  const input = bodySchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400 });
  const { orderId } = await params;
  const db = openDb();
  try {
    const messageId = await handleReply(db, orderId, input.data.text.trim());
    return Response.json({ messageId });
  } catch (error) {
    if (error instanceof UnknownOrderError)
      return new Response(null, { status: 404 });
    throw error;
  } finally {
    db.close();
  }
}
