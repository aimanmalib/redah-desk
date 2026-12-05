import type { ThreadEvent } from "@openai/codex-sdk";
import { commandEnvironment } from "./commands";
import type { CompileInput } from "./input";

export interface Runner {
  run(
    prompt: string,
    options: {
      root: string;
      input: CompileInput;
      signal: AbortSignal;
    },
  ): AsyncIterable<ThreadEvent>;
}

export async function loadCodex() {
  const { Codex } = await import("@openai/codex-sdk");
  return Codex;
}

export const codexRunner: Runner = {
  async *run(prompt, { root, signal }) {
    const Codex = await loadCodex();
    const codex = new Codex({ env: commandEnvironment() });
    const thread = codex.startThread({
      workingDirectory: root,
      sandboxMode: "workspace-write",
      approvalPolicy: "never",
    });
    const { events } = await thread.runStreamed(prompt, { signal });
    yield* events;
  },
};
