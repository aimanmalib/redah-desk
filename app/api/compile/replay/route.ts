import { openDb } from "../../../../src/db";
import { apiError, errorMessage, publicRequest } from "../../../../src/compiler/http";
import { replayCompile } from "../../../../src/compiler/replay";

export async function POST(request: Request) {
  if (publicRequest(request)) return apiError("Not found", 404);
  const db = openDb();
  try {
    const run = await replayCompile(db);
    if (run.status !== "green") return apiError(run.error ?? "Replay failed", 422);
    return Response.json({ runId: run.id });
  } catch (error) {
    return apiError(errorMessage(error), 422);
  } finally {
    db.close();
  }
}
