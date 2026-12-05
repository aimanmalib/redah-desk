import desk from "../../../../config/desk.json";
import { publicRequest } from "../../../../src/compiler/http";
import { openDb } from "../../../../src/db";
import { confirmRecord } from "../../../../src/signals/store";

export async function POST(request: Request) {
  if (publicRequest(request)) return new Response(null, { status: 404 });
  const body: unknown = await request.json().catch(() => null);
  if (
    !body ||
    typeof body !== "object" ||
    !("id" in body) ||
    typeof body.id !== "string"
  )
    return new Response(null, { status: 400 });
  const db = openDb();
  try {
    return new Response(null, {
      status: confirmRecord(db, body.id, desk.operator) ? 204 : 409,
    });
  } finally {
    db.close();
  }
}
