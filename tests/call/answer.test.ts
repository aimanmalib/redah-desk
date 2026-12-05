import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { POST } from "../../app/api/call/[orderId]/answer/route";
import * as database from "../../src/db";
import words from "../../locales/en/call.json";
import { answerCall } from "../../src/call/answer";
import { handleReply, renderMessage, threadFor } from "../../src/chat/thread";
import { orderWithAudit } from "../../src/orders/queries";
import samples from "../../data/fixtures/replies/expected.json";
import { callFixture, id } from "./fixture";

it.each(Object.keys(samples))(
  "handles %s through the same policy as chat",
  async (name) => {
    const called = await callFixture();
    const typed = await callFixture();
    try {
      const reply = readFileSync(
        `data/fixtures/replies/${name}`,
        "utf8",
      ).trim();
      const result = await postAnswer(called, {
        heard: reply,
        answer: "ignored",
      });
      const replyId = await handleReply(typed, id, reply);
      const messages = threadFor(typed, id);
      expect(result.intent).toBe(
        messages.find((message) => message.id === replyId)?.intent,
      );
      expect(result.status).toBe(orderWithAudit(typed, id)?.order.status);
      const audit = (db: typeof called) =>
        orderWithAudit(db, id)?.audit.map(({ message_id, ...row }) => ({
          ...row,
          id: expect.any(String),
          message: Boolean(message_id),
        }));
      expect(audit(called)).toEqual(audit(typed));
      expect(threadFor(called, id).map(renderMessage)).toEqual(
        messages.map(renderMessage),
      );
      if (messages.at(-1)?.direction === "out")
        expect(result.say).toBe(renderMessage(messages.at(-1)!));
    } finally {
      called.close();
      typed.close();
    }
  },
);

it("asks again on silence and escalates the second unclear reply", async () => {
  const db = await callFixture();
  try {
    expect(
      await answerCall(db, id, "en", { heard: "", answer: "" }),
    ).toMatchObject({
      intent: "unclear",
      say: words["call.say.unclear"],
      done: false,
    });
    expect(
      await answerCall(db, id, "en", { heard: "", answer: "👍" }),
    ).toMatchObject({
      intent: "unclear",
      status: "escalated",
      say: words["call.say.person"],
      done: true,
    });
  } finally {
    db.close();
  }
});

async function postAnswer(
  db: database.Db,
  input: { heard: string; answer: string },
) {
  const open = vi.spyOn(database, "openDb").mockReturnValue(db);
  const close = vi.spyOn(db, "close").mockReturnValue(db);
  try {
    const result = await POST(
      new Request(`http://localhost/api/call/${id}/answer?lang=ms`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
      { params: Promise.resolve({ orderId: id }) },
    );
    expect(result.status).toBe(200);
    return await result.json();
  } finally {
    close.mockRestore();
    open.mockRestore();
  }
}

it("uses the tool argument when the transcript is empty", async () => {
  const db = await callFixture();
  try {
    const answer = readFileSync(
      "data/fixtures/replies/relocated-ms-pps.txt",
      "utf8",
    ).trim();
    expect(await postAnswer(db, { heard: "", answer })).toMatchObject({
      intent: "relocated",
      status: "redirected",
      done: true,
    });
    expect(
      threadFor(db, id).find(({ kind }) => kind === "call")?.transcript,
    ).toBe(answer);
  } finally {
    db.close();
  }
});

it.each([
  ["ms", "ms", "terjejas oleh banjir;"],
  ["en", "ms", "affected by flood;"],
  ["en", "en", "affected by flood;"],
] as const)(
  "speaks the disruption name in %s for a %s buyer when a hold stays in place",
  async (locale, buyerLocale, phrase) => {
    const db = await callFixture("danger", buyerLocale);
    try {
      const heard = readFileSync(
        `data/fixtures/replies/still_here-${locale}-1.txt`,
        "utf8",
      ).trim();
      const result = await answerCall(db, id, locale, { heard });
      expect(result).toMatchObject({
        intent: "still_here",
        status: "held",
        done: true,
      });
      expect(result.say).toContain(phrase);
    } finally {
      db.close();
    }
  },
);
