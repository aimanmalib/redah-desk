import { afterEach, expect, test, vi } from "vitest";
import { mode, now, setNow } from "../src/lib/clock";
import config from "../config/clock.json";

afterEach(() => {
  setNow(null);
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

test("uses the recorded demo time by default", () => {
  vi.stubEnv("REDAH_OFFLINE", undefined);
  expect(mode()).toBe("recorded");
  expect(now()).toEqual(new Date(config.demo_now));
});

test("allows the environment to select the live clock", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-05T01:00:00Z"));
  vi.stubEnv("REDAH_OFFLINE", "0");
  expect(mode()).toBe("live");
  expect(now()).toEqual(new Date("2026-12-05T01:00:00Z"));
  vi.stubEnv("REDAH_OFFLINE", "1");
  expect(mode()).toBe("recorded");
  expect(now()).toEqual(new Date(config.demo_now));
});

test("supports replay time overrides and resets", () => {
  vi.stubEnv("REDAH_OFFLINE", "1");
  const replayTime = new Date("2026-11-17T00:14:00Z");
  setNow(replayTime);
  expect(now()).toEqual(replayTime);
  setNow(null);
  expect(now()).toEqual(new Date(config.demo_now));
});
