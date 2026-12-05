import { readFile, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { z } from "zod";
import { loadRuns } from "../built/runs";
import { openDb } from "../db";
import { boardHeadline } from "../desk/board";
import { liveHeadlineData } from "../desk/live";

const address = z.url({ protocol: /^https?$/ });
const count = z.int().nonnegative();
const replaySummary = z
  .object({ failed_attempts: count, held_at_end: count })
  .transform(({ failed_attempts: failed, held_at_end: left }) => ({
    failed,
    left,
  }));
const sensitivityRows = z.array(
  z.object({ factor: z.number(), avoided: z.int() }),
);
const deckConfig = z.object({
  dataset: z.object({
    url: address,
    openings_with_evacuees: count,
    gauge_warned_first: count,
  }),
  event: z.string().min(1),
});

function inside(root: string, path: string) {
  const name = relative(root, path);
  return (
    Boolean(name) &&
    name !== ".." &&
    !name.startsWith(`..${sep}`) &&
    !isAbsolute(name)
  );
}

async function localPath(root: string, name: string) {
  const path = resolve(/* turbopackIgnore: true */ root, name);
  if (!inside(root, path)) return undefined;
  try {
    const actual = await realpath(/* turbopackIgnore: true */ path);
    return inside(root, actual) ? actual : undefined;
  } catch {
    return undefined;
  }
}

async function readText(root: string, name: string) {
  const path = await localPath(root, name);
  if (!path) return undefined;
  try {
    return await readFile(/* turbopackIgnore: true */ path, "utf8");
  } catch {
    return undefined;
  }
}

async function readJson<T>(root: string, name: string, schema: z.ZodType<T>) {
  const text = await readText(root, name);
  if (text === undefined) return undefined;
  try {
    const result = schema.safeParse(JSON.parse(text));
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

async function readReplay(root: string) {
  const prefix = "replay/window-2026-11-17";
  const readSummary = (policy: string) =>
    readJson(root, `${prefix}-${policy}.json`, replaySummary);
  const [agent, deliver_anyway, hold_all, rows] = await Promise.all([
    readSummary("agent"),
    readSummary("deliver_anyway"),
    readSummary("hold_all"),
    readJson(root, `${prefix}-sensitivity.json`, sensitivityRows),
  ]);
  const half = rows?.find((row) => row.factor === 0.5)?.avoided;
  const high = rows?.find((row) => row.factor === 1.5)?.avoided;
  return {
    replay: {
      ...(agent && { agent }),
      ...(deliver_anyway && { deliver_anyway }),
      ...(hold_all && { hold_all }),
    },
    sensitivity: {
      ...(half !== undefined && { half }),
      ...(high !== undefined && { high }),
    },
  };
}

async function runTotals(root: string) {
  const path = await localPath(root, "data/codex-runs.json");
  const log = path ? await loadRuns(path) : null;
  if (log) {
    const { runs, cards } = log.totals;
    return { runs, cards };
  }
}

async function publicAddress(root: string) {
  const config = await readJson(
    root,
    "config/public.json",
    z.object({ url_file: z.string() }),
  );
  if (!config) return undefined;
  const path = resolve(/* turbopackIgnore: true */ root, config.url_file);
  if (!inside(root, path)) return undefined;
  const text = await readFile(/* turbopackIgnore: true */ path, "utf8").catch(
    () => undefined,
  );
  const link = text?.trim();
  return address.safeParse(link).success ? link : undefined;
}

export async function deckFiles(root = process.cwd()) {
  root = await realpath(/* turbopackIgnore: true */ root).catch(() =>
    resolve(/* turbopackIgnore: true */ root),
  );
  const [
    replay,
    registry,
    actions,
    runs,
    deck,
    repository,
    demoUrl,
    publicUrl,
  ] = await Promise.all([
    readReplay(root),
    readJson(
      root,
      "config/playbooks.json",
      z.array(
        z
          .object({
            id: z.string(),
            version: z.int(),
            enabled: z.boolean(),
          })
          .passthrough(),
      ),
    ),
    readJson(
      root,
      "config/actions.json",
      z.object({ menu: z.array(z.string()) }),
    ),
    runTotals(root),
    readJson(root, "config/deck.json", deckConfig),
    readJson(root, "config/dataset.json", z.object({ code_url: address })),
    readJson(root, "config/site.json", z.object({ url: address })),
    publicAddress(root),
  ]);
  return {
    ...replay,
    playbooks: registry?.filter(({ enabled }) => enabled),
    actions: actions?.menu,
    runs,
    deck,
    repository: repository?.code_url,
    demoUrl: demoUrl?.url,
    publicUrl,
  };
}

export async function deckFacts() {
  const files = await deckFiles();
  const db = openDb();
  try {
    const { board, orders: rows } = liveHeadlineData(db);
    const {
      orders,
      responses: [asked, held],
    } = boardHeadline(board, rows);
    const districts = board.filter(
      ({ needs_action }) => needs_action > 0,
    ).length;
    return { ...files, desk: { districts, orders, asked, held } };
  } finally {
    db.close();
  }
}
