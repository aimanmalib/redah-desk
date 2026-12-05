import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { compile } from "../../src/compiler/run";
import { checkout, input } from "../compiler/fixture";

it("rejects a simulated out-of-scope file change before testing or registration", async () => {
  const fixture = await checkout();
  const { db, root, write } = fixture;
  const protectedPath = "src/engine/guard.ts";
  const registryPath = "config/playbooks.json";
  const registry = readFileSync(join(root, registryPath), "utf8");
  const test = vi.fn();
  try {
    const { run } = await compile(db, input, {
      root,
      openPr: false,
      test,
      runner: {
        async *run() {
          write(protectedPath, "// unexpected change in fixture\n");
          yield {
            type: "turn.completed",
            usage: {
              input_tokens: 0,
              cached_input_tokens: 0,
              output_tokens: 0,
              cache_write_input_tokens: 0,
              reasoning_output_tokens: 0,
            },
          };
        },
      },
    }).completion;
    expect(run).toMatchObject({
      status: "failed",
      error: `Changes outside the playbook: ${protectedPath}`,
    });
    expect(test).not.toHaveBeenCalled();
    expect(readFileSync(join(root, protectedPath), "utf8")).toBe("original\n");
    expect(readFileSync(join(root, registryPath), "utf8")).toBe(registry);
  } finally {
    fixture.cleanup();
  }
});
