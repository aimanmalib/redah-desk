import { expect, test } from "vitest";
import { propose } from "../../src/playbooks/storm";
import { context, order, record } from "../engine/fixtures";

test.each([
  ["watch", "deliver_as_normal", undefined],
  ["warning", "hold_at_hub", "awaiting_buyer"],
  ["danger", "hold_at_hub", "held"],
] as const)(
  "storm %s uses the matching flood rules",
  (level, action, status) => {
    const result = propose(
      order,
      [{ ...record, level, type: "storm" }],
      context,
    );
    expect(result).toMatchObject({ action, level, playbook_id: "storm" });
    expect(result?.status).toBe(status);
    if (level === "watch") expect(result?.message_template_id).toBeUndefined();
  },
);
