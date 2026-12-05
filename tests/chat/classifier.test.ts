import { readFileSync, readdirSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import models from "../../config/models.json";
import expected from "../../data/fixtures/replies/expected.json";
import { classifyReply } from "../../src/chat/classifier";
import * as model from "../../src/lib/model";
import { order } from "../engine/fixtures";

const path = "data/fixtures/replies";
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it("classifies every recorded reply exactly as expected", async () => {
  expect(
    readdirSync(path)
      .filter((name) => name.endsWith(".txt"))
      .sort(),
  ).toEqual(Object.keys(expected).sort());
  for (const [name, classification] of Object.entries(expected)) {
    expect(
      await classifyReply(
        readFileSync(`${path}/${name}`, "utf8"),
        order.address,
      ),
    ).toEqual(classification);
  }
  expect(await classifyReply("", order.address)).toMatchObject({
    intent: "unclear",
  });
});

it("uses only the reply and destination district and state, and rejects unknown districts", async () => {
  vi.stubEnv("REDAH_FAKE_MODEL", "0");
  const classify = vi.fn().mockResolvedValue({
    intent: "relocated",
    place: "My aunt's house",
    district: "Imaginary",
    evacuation_centre: false,
  });
  vi.spyOn(model, "getModel").mockReturnValue({ classify, complete: vi.fn() });
  expect(await classifyReply("I moved", order.address)).toMatchObject({
    district: null,
  });
  const prompt = classify.mock.calls[0][1];
  expect(prompt).toContain("I moved");
  expect(prompt).toContain(order.address.district);
  expect(prompt).toContain(order.address.state);
  expect(prompt).not.toContain(order.address.line);
});

it("records model errors and deadlines as unavailable", async () => {
  vi.useFakeTimers();
  const classify = vi
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockImplementationOnce(() => new Promise(() => {}));
  vi.spyOn(model, "getModel").mockReturnValue({ classify, complete: vi.fn() });
  const fallback = { intent: "unclear", reason: "model unavailable" };
  expect(await classifyReply("yes", order.address)).toMatchObject(fallback);
  const pending = classifyReply("yes", order.address);
  await vi.advanceTimersByTimeAsync(models.model_timeout_ms);
  expect(await pending).toMatchObject(fallback);
});
