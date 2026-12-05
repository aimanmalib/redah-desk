import {
  mkdtemp,
  readFile,
  rm,
  writeFile,
  mkdir,
  symlink,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import en from "../../locales/en/deck.json";
import ms from "../../locales/ms/deck.json";
import { deckFiles } from "../../src/deck/facts";

test("deck figures agree with the current replay files", async () => {
  const facts = await deckFiles();
  for (const policy of ["agent", "deliver_anyway", "hold_all"] as const) {
    const summary = JSON.parse(
      await readFile(`replay/window-2026-11-17-${policy}.json`, "utf8"),
    );
    expect(facts.replay[policy]).toStrictEqual({
      failed: summary.failed_attempts,
      left: summary.held_at_end,
    });
  }
  const rows: { factor: number; avoided: number }[] = JSON.parse(
    await readFile("replay/window-2026-11-17-sensitivity.json", "utf8"),
  );
  expect(facts.sensitivity).toStrictEqual({
    half: rows.find(({ factor }) => factor === 0.5)?.avoided,
    high: rows.find(({ factor }) => factor === 1.5)?.avoided,
  });
});

test("missing and damaged inputs leave the other facts available", async () => {
  const root = await mkdtemp(join(tmpdir(), "redah-deck-"));
  try {
    const empty = {
      replay: {},
      sensitivity: {},
      playbooks: undefined,
      actions: undefined,
      runs: undefined,
      deck: undefined,
      repository: undefined,
      demoUrl: undefined,
      publicUrl: undefined,
    };
    expect(await deckFiles(join(root, "absent"))).toStrictEqual(empty);

    await mkdir(join(root, "replay"));
    await mkdir(join(root, "config"));
    await writeFile(join(root, "replay/window-2026-11-17-agent.json"), "{");
    const summary = { failed_attempts: 4, held_at_end: 2 };
    await writeFile(
      join(root, "replay/window-2026-11-17-hold_all.json"),
      JSON.stringify(summary),
    );
    await writeFile(
      join(root, "config/public.json"),
      JSON.stringify({ url_file: "../public-url.txt" }),
    );
    expect(await deckFiles(root)).toStrictEqual({
      ...empty,
      replay: {
        hold_all: {
          failed: summary.failed_attempts,
          left: summary.held_at_end,
        },
      },
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("English and Malay decks have the same copy keys", () => {
  expect(Object.keys(ms).sort()).toEqual(Object.keys(en).sort());
});

test("public addresses are trimmed, require HTTP, and use a path under the root", async () => {
  const directory = await mkdtemp(join(tmpdir(), "redah-deck-public-"));
  const root = join(directory, "root");
  try {
    await mkdir(join(root, "config"), { recursive: true });
    const config = join(root, "config/public.json");
    const url = "https://example.test";
    await writeFile(config, JSON.stringify({ url_file: "url.txt" }));
    await writeFile(join(root, "url.txt"), `  ${url}\n`);
    expect((await deckFiles(root)).publicUrl).toBe(url);

    await writeFile(join(root, "url.txt"), "file:///example");
    expect((await deckFiles(root)).publicUrl).toBeUndefined();

    await writeFile(join(directory, "url.txt"), url);
    await writeFile(config, JSON.stringify({ url_file: "../url.txt" }));
    expect((await deckFiles(root)).publicUrl).toBeUndefined();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("the public URL file can link to a file outside the root", async () => {
  const directory = await mkdtemp(join(tmpdir(), "redah-deck-public-"));
  const root = join(directory, "root");
  try {
    await mkdir(join(root, "config"), { recursive: true });
    const url = "https://example.test";
    await writeFile(
      join(root, "config/public.json"),
      JSON.stringify({ url_file: "url.txt" }),
    );
    const target = join(directory, "url.txt");
    await writeFile(target, `  ${url}\n`);
    await symlink(target, join(root, "url.txt"));
    expect((await deckFiles(root)).publicUrl).toBe(url);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
