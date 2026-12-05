import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { fill, type Translate } from "../../src/desk/format";

const log = z.object({
  totals: z.object({ runs: z.number(), cards: z.number() }),
});

async function builtTotals() {
  const path = join(process.cwd(), "data", "codex-runs.json");
  try {
    const parsed = log.safeParse(
      JSON.parse(await readFile(/* turbopackIgnore: true */ path, "utf8")),
    );
    return parsed.success ? parsed.data.totals : null;
  } catch {
    return null;
  }
}

export async function LandingLinks({
  t,
  publicRequest,
}: {
  t: Translate;
  publicRequest: boolean;
}) {
  const totals = await builtTotals();
  return (
    <>
      {totals && (
        <p className="mt-4">
          <a className="underline underline-offset-2" href="/built">
            {fill(t("landing.built"), totals)}
          </a>
        </p>
      )}
      {!publicRequest && (
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
          <a className="underline underline-offset-2" href="/exercise">
            {t("landing.more.exercise")}
          </a>
          <a className="underline underline-offset-2" href="/sources">
            {t("landing.more.sources")}
          </a>
        </p>
      )}
    </>
  );
}
