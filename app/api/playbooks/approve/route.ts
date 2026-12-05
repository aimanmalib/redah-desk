import { engineReplanner } from "../../../../src/compiler/replanner";
import { openDb } from "../../../../src/db";
import { approve } from "../../../../src/compiler/approvals";
import {
  apiError,
  errorMessage,
  publicRequest,
} from "../../../../src/compiler/http";

export async function POST(request: Request) {
  if (publicRequest(request)) return apiError("Not found", 404);
  const body = await request.json().catch(() => null);
  if (typeof body?.runId !== "string") return apiError("Supply a runId", 400);
  const db = openDb();
  try {
    return Response.json(await approve(db, body.runId, engineReplanner));
  } catch (error) {
    return apiError(errorMessage(error), 422);
  } finally {
    db.close();
  }
}
