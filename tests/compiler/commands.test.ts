import { afterEach, expect, it, vi } from "vitest";
import { command } from "../../src/compiler/commands";

afterEach(() => vi.unstubAllEnvs());

it.each([false, true])(
  "keeps Next server state out of child commands (test mode %s)",
  async (test) => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("NEXT_PRIVATE_START_TIME", "1");
    vi.stubEnv("__NEXT_PRIVATE_ORIGIN", "http://localhost:3000");
    vi.stubEnv("__NEXT_PROCESSED_ENV", "true");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PORT", "3000");
    vi.stubEnv("REDAH_OFFLINE", "1");

    const result = await command(
      process.cwd(),
      process.execPath,
      [
        "-p",
        "JSON.stringify({ NEXT_RUNTIME: process.env.NEXT_RUNTIME, " +
          "NEXT_PRIVATE_START_TIME: process.env.NEXT_PRIVATE_START_TIME, " +
          "__NEXT_PRIVATE_ORIGIN: process.env.__NEXT_PRIVATE_ORIGIN, " +
          "__NEXT_PROCESSED_ENV: process.env.__NEXT_PROCESSED_ENV, " +
          "NODE_ENV: process.env.NODE_ENV, PORT: process.env.PORT, " +
          "REDAH_OFFLINE: process.env.REDAH_OFFLINE })",
      ],
      { test },
    );

    expect(result.ok, result.output).toBe(true);
    expect(JSON.parse(result.stdout)).toEqual(
      test ? { NODE_ENV: "test", REDAH_OFFLINE: "1" } : { REDAH_OFFLINE: "1" },
    );
    expect(process.env.NEXT_RUNTIME).toBe("nodejs");
  },
);
