import { readLatest } from "../../../../src/replay/files";

export async function GET(): Promise<Response> {
  return Response.json(await readLatest());
}
