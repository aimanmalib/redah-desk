import { expect, it } from "vitest";
import config from "../../config/call.json";
import models from "../../config/models.json";
import { buildSession, turnDetection } from "../../src/call/session";
import { order } from "../engine/fixtures";
import { buyer, callFixture, id } from "./fixture";

it("builds a localized question and excludes private fields", async () => {
  const db = await callFixture();
  try {
    const session = buildSession(db, id, "ms");
    expect(session.instructions).toContain(`pesanan ${id}`);
    expect(session.instructions).toContain("Adakah anda masih di alamat asal?");
    expect(session.instructions).toContain("Klang");
    expect(session.instructions).toContain("Amaran");
    for (const secret of [
      buyer,
      order.buyer_phone_masked,
      order.address.line,
    ]) {
      expect(session.instructions).not.toContain(secret);
    }
    expect(session.instructions).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
    expect(session.tools).toEqual([
      expect.objectContaining({
        name: "record_answer",
        parameters: {
          type: "object",
          required: ["answer"],
          properties: { answer: { type: "string" } },
        },
      }),
    ]);
    expect(session.model).toBe(models.realtime);
    expect(session.audio.output.voice).toBe(config.voice);
  } finally {
    db.close();
  }
});

it("sets turn detection for both modes", () => {
  expect(turnDetection("push_to_talk")).toBeNull();
  expect(turnDetection("server_vad")).toEqual({
    type: "server_vad",
    silence_duration_ms: 700,
  });
});

it("returns rules only for a fake session and 404 for an unlisted sample", async () => {
  const { POST } = await import("../../app/api/call/[orderId]/session/route");
  const { GET } = await import("../../app/api/call/sample/[name]/route");
  const request = new Request(
    "http://localhost/api/call/call-order/session?lang=en",
  );
  const response = await POST(request, {
    params: Promise.resolve({ orderId: id }),
  });
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ reason: "rules only" });
  expect(
    (await GET(request, { params: Promise.resolve({ name: "other.mp3" }) }))
      .status,
  ).toBe(404);
  const audio = await GET(request, {
    params: Promise.resolve({ name: "relocated-ms-pps.mp3" }),
  });
  expect(audio.headers.get("Content-Type")).toBe("audio/mpeg");
  expect((await audio.arrayBuffer()).byteLength).toBeGreaterThan(0);
});
