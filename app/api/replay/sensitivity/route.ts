import { readSensitivity } from "../../../../src/replay/files";

export async function GET(): Promise<Response> {
  return Response.json(await readSensitivity());
}
