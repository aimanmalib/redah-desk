import { expect, it } from "vitest";
import { openDb } from "../../src/db";
import { createRun, eventsFor } from "../../src/compiler/store";

it("updates the plan and command in place and cleans repository paths and links", () => {
  const db = openDb(":memory:");
  const run = createRun(db, "road_closure");
  const root = "/abs/path";
  const record = run.events(root);
  record({
    type: "item.started",
    item: {
      id: "p",
      type: "todo_list",
      items: [{ text: root + "/plan", completed: false }],
    },
  });
  record({
    type: "item.started",
    item: {
      id: "c",
      type: "command_execution",
      command: root + "/test",
      aggregated_output: "",
      status: "in_progress",
    },
  });
  record({
    type: "item.completed",
    item: {
      id: "p",
      type: "todo_list",
      items: [{ text: "Done", completed: true }],
    },
  });
  record({
    type: "item.completed",
    item: {
      id: "c",
      type: "command_execution",
      command: root + "/test",
      aggregated_output: "",
      status: "completed",
      exit_code: 0,
    },
  });
  record({
    type: "item.completed",
    item: {
      id: "m",
      type: "agent_message",
      text: "Changed only [the playbook](/abs/path/src/playbooks/x.ts)",
    },
  });
  expect(eventsFor(db, run.id).map(({ text }) => text)).toEqual([
    "[x] Done",
    "test (exit 0)",
    "Changed only the playbook",
  ]);
  db.close();
});
