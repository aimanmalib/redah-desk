import { describe, expect, it } from "vitest";
import { fixtureOrder } from "../../src/desk/_fixtures";
import { noteData } from "../../src/desk/note";
import { getDictionary } from "../../src/lib/i18n";
import { visitorNote } from "../../src/public/note";

const answered = fixtureOrder("RDH-30871")!;
const unanswered = fixtureOrder("RDH-31000")!;

describe.each(["en", "ms"] as const)("visitor note in %s", (locale) => {
  const dictionary = getDictionary(locale);
  const t = (key: string) => dictionary[key] ?? key;

  it("only shows a note for the visitor's own parcel after an inbound reply", () => {
    const rows = [answered, unanswered];
    expect(visitorNote(rows, unanswered.order.id, t)).toBeUndefined();
    expect(visitorNote(rows, "missing", t)).toBeUndefined();
  });

  it.each(["text", "voice", "call"] as const)(
    "uses the desk wording, stamp, and pickup lane after a %s reply",
    (kind) => {
      const row = {
        ...answered,
        messages: answered.messages.map((message) => ({ ...message, kind })),
      };
      const note = noteData(row, t)!;
      expect(row.messages.find(({ direction }) => direction === "in")?.at).toBe(
        row.at,
      );
      expect(visitorNote([unanswered, row], row.order.id, t)).toEqual({
        lines: note.lines.slice(-5),
        stamp: note.stamp,
        lane: t("ops.lane.redirected"),
      });
    },
  );

  it("shows the delivery stamp without a lane after a still-here reply", () => {
    const row = {
      ...answered,
      order: { ...answered.order, status: "open" as const },
      action: "deliver_as_normal" as const,
      messages: answered.messages.map((message) =>
        message.direction === "in"
          ? { ...message, intent: "still_here" as const }
          : message,
      ),
    };
    expect(visitorNote([row], row.order.id, t)).toMatchObject({
      stamp: t("ops.stamp.delivered"),
      lane: undefined,
    });
  });
});
