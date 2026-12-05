import { after } from "next/server";
import { openDb } from "../../../src/db";
import {
  apiError,
  errorMessage,
  publicRequest,
} from "../../../src/compiler/http";
import { deskCompileInput } from "../../../src/compiler/input";
import { compile } from "../../../src/compiler/run";

export async function POST(request: Request) {
  if (publicRequest(request)) return apiError("Not found", 404);
  const body: unknown = await request.json().catch(() => null);
  const db = openDb();
  try {
    const input = deskCompileInput(body, db);
    if (!input.success) {
      db.close();
      return apiError("Supply a bulletin and disruption record", 400);
    }
    const { runId, completion } = compile(db, input.data);
    after(async () => {
      try {
        await completion;
      } finally {
        db.close();
      }
    });
    return Response.json({ runId }, { status: 202 });
  } catch (error) {
    db.close();
    return apiError(errorMessage(error), 409);
  }
}
