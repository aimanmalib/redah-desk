import { expect, it } from "vitest";
import { openDb } from "../../src/db";
import { deskCompileInput } from "../../src/compiler/input";
import { buildPrompt } from "../../src/compiler/prompt";
import { input } from "./fixture";

it("supplies the contract, bulletin, records, policy and test conventions", () => {
  const prompt = buildPrompt(process.cwd(), {
    bulletin: "A closure notice",
    records: input.records,
    intent: "Hold if needed",
  });
  for (const text of [
    "interface Playbook",
    "A closure notice",
    "Kuala Krai",
    "Hold if needed",
    "src/engine/",
    "tests/acceptance/",
    "src/compiler/fake/",
    "npx vitest run tests/playbooks/road-closure.test.ts",
  ])
    expect(prompt).toContain(text);
});

it("reads the original bulletin when the desk sends only a record and intent", () => {
  const db = openDb(":memory:");
  try {
    db.prepare(
      "INSERT INTO signals (id, source, fetched_at, raw) VALUES (?, 'bulletin', ?, ?)",
    ).run("bulletin", "2026-11-19T18:00:00+08:00", "The full bulletin");
    const result = deskCompileInput(
      {
        record: { ...input.records[0], source_refs: ["bulletin"] },
        intent: "Use the revised desk intent",
      },
      db,
    );
    expect(result).toMatchObject({
      success: true,
      data: {
        bulletin: "The full bulletin",
        intent: "Use the revised desk intent",
      },
    });
  } finally {
    db.close();
  }
});
