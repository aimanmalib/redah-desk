import { openDb } from "../../../../../src/db";
import { readRunCode } from "../../../../../src/compiler/code";
import { apiError, publicRequest } from "../../../../../src/compiler/http";
import { getRun } from "../../../../../src/compiler/store";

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
    const path = new URL(request.url).searchParams.get("path");
    return Response.json({ files: readRunCode(run, path) });
  } catch {
    return apiError("Code unavailable for this path", 404);
  } finally {
    db.close();
  }
}
