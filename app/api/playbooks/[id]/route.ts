import { engineReplanner } from "../../../../src/compiler/replanner";
import {
  apiError,
  errorMessage,
  publicRequest,
} from "../../../../src/compiler/http";
import { playbookPaths } from "../../../../src/compiler/input";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (publicRequest(request)) return apiError("Not found", 404);
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  if (typeof body?.enabled !== "boolean")
    return apiError("Supply enabled as a boolean", 400);
  try {
    playbookPaths(id);
    await engineReplanner.setEnabled(id, body.enabled);
    return Response.json({ id, enabled: body.enabled });
  } catch (error) {
    return apiError(errorMessage(error), 422);
  }
}

export { PATCH as POST };
