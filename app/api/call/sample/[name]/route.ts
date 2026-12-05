import { readFile } from "node:fs/promises";
import { join } from "node:path";
import samples from "@/data/fixtures/voice/expected.json";

export async function GET(
  _request: Request,
  context: { params: Promise<{ name: string }> },
) {
  const { name } = await context.params;
  if (!Object.hasOwn(samples, name)) return new Response(null, { status: 404 });
  const audio = await readFile(
    join(process.cwd(), "data/fixtures/voice", name),
  );
  return new Response(new Uint8Array(audio), {
    headers: { "Content-Type": "audio/mpeg" },
  });
}
