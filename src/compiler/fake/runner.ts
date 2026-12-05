import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { playbookPaths } from "../input";
import type { Runner } from "../runner";
import { source, tests } from "./road-closure";

export const fakeRunner: Runner = {
  async *run(_prompt, { root, input }) {
    if (input.records[0].type !== "road_closure") {
      yield {
        type: "error",
        message: "No recorded compile for this disruption type",
      };
      return;
    }

    const items = [
      { text: "Write the road closure playbook and tests", completed: false },
    ];
    yield {
      type: "item.started",
      item: { id: "plan", type: "todo_list", items },
    };
    const paths = playbookPaths("road-closure");
    for (const [index, path] of paths.entries()) {
      const file = join(root, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, index === 0 ? source : tests);
    }
    yield {
      type: "item.completed",
      item: {
        id: "files",
        type: "file_change",
        status: "completed",
        changes: paths.map((path) => ({ path: join(root, path), kind: "add" })),
      },
    };
    const command = `npx vitest run ${paths[1]}`;
    yield {
      type: "item.started",
      item: {
        id: "test",
        type: "command_execution",
        command,
        aggregated_output: "Recorded run",
        status: "in_progress",
      },
    };
    yield {
      type: "item.completed",
      item: {
        id: "test",
        type: "command_execution",
        command,
        aggregated_output: "Recorded run",
        status: "completed",
        exit_code: 0,
      },
    };
    yield {
      type: "item.completed",
      item: {
        id: "plan",
        type: "todo_list",
        items: [{ ...items[0], completed: true }],
      },
    };
    yield {
      type: "item.completed",
      item: {
        id: "summary",
        type: "agent_message",
        text: "Wrote the road closure playbook and tests (recorded run).",
      },
    };
  },
};
