import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import samples from "../../data/fixtures/voice/expected.json";
import { handleReply, threadFor } from "../../src/chat/thread";
import { voiceForm } from "../../components/chat/voice-upload";
import { handleVoice, transcribe } from "../../src/chat/voice";
import { openDb } from "../../src/db";
import { decideOrder } from "../../src/engine/loop";
import { setNow } from "../../src/lib/clock";
import { orderWithAudit } from "../../src/orders/queries";
import { upsertRecords } from "../../src/signals/store";
import { at, order, record } from "../engine/fixtures";

const fixture = (name: string) => readFile(join("data/fixtures/voice", name));

it.each(Object.entries(samples))(
  "transcribes %s offline",
  async (name, sample) => {
    expect(await transcribe(await fixture(name), "audio/mpeg")).toBe(
      sample.transcript,
    );
  },
);

it("returns null for unknown audio", async () => {
  expect(await transcribe(Buffer.from("unknown"), "audio/webm")).toBeNull();
});

it.each(["webm", "mp4"])("uploads browser audio with a .%s filename", (ext) => {
  const blob = new Blob(["audio"], { type: `audio/${ext};codecs=example` });
  expect(voiceForm(blob)?.get("audio")).toMatchObject({ name: `voice.${ext}` });
});

async function respond(directory: string, voice: boolean) {
  const db = openDb();
  setNow(at);
  try {
    db.prepare(
      `
      INSERT INTO orders (
        id, seller_id, buyer_id, buyer_name, buyer_lang, buyer_phone_masked,
        address, hub_id, items_summary, value_rm, cod, status, promise_date,
        dispatched_at, created_at
      ) VALUES (
        @id, @seller_id, @buyer_id, @buyer_name, @buyer_lang, @buyer_phone_masked,
        @address, @hub_id, @items_summary, @value_rm, @cod, @status, @promise_date,
        @dispatched_at, @created_at
      )
    `,
    ).run({
      ...order,
      address: JSON.stringify(order.address),
      cod: Number(order.cod),
    });
    upsertRecords(db, [{ ...record, level: "warning" }]);
    await decideOrder(db, order.id);
    const name = "relocated-ms-pps.mp3";
    const sample = samples[name];
    const audio = await fixture(name);
    if (voice) await handleVoice(db, order.id, audio, "audio/mpeg", directory);
    else await handleReply(db, order.id, sample.transcript);
    const [, reply, confirmation] = threadFor(db, order.id);
    if (voice) {
      const path = join(directory, `${sample.sha256}.mp3`);
      expect(reply).toMatchObject({
        kind: "voice",
        audio_path: path,
        transcript: sample.transcript,
      });
      expect(await readFile(path)).toEqual(audio);
    }
    return {
      intent: reply.intent,
      template: confirmation?.template_id,
      action: orderWithAudit(db, order.id)?.audit.at(-1)?.action_taken,
    };
  } finally {
    setNow(null);
    db.close();
  }
}

it("classifies a voice note and makes the same decision as a typed reply", async () => {
  const directory = await mkdtemp(join(tmpdir(), "redah-voice-"));
  try {
    const typed = await respond(directory, false);
    expect(typed).toEqual({
      intent: "relocated",
      template: "confirm_redirect",
      action: "redirect_pickup_point",
    });
    expect(await respond(directory, true)).toEqual(typed);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
