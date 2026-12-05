import { openDb } from "../../../../../src/db";
import { apiError, publicRequest } from "../../../../../src/compiler/http";
import { eventsFor, getRun } from "../../../../../src/compiler/store";

export async function GET(
  request: Request,
  context: { params: Promise<{ runId: string }> },
) {
  if (publicRequest(request)) return apiError("Not found", 404);
  const { runId } = await context.params;
  const db = openDb();
  try {
    const run = getRun(db, runId);
    if (!run) return apiError("Run not found", 404);
    return Response.json({ run, events: eventsFor(db, runId) });
  } finally {
    db.close();
  }
}
