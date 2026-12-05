import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import sources from "../../config/sources.json";
import { readToday } from "../../src/landing/today";

const page = readFileSync("data/fixtures/jkm-pps-2026-11-17.html", "utf8");
const settings = { enabled: true, cache_minutes: 15, timeout_ms: 6000 };

function setup(
  fetchPage = vi.fn<typeof fetch>(async () => new Response(page)),
) {
  let time = 0;
  const deps = { fetch: fetchPage, now: () => time };
  return {
    fetchPage,
    read: () => readToday(deps, settings),
    advance: (ms: number) => {
      time += ms;
    },
  };
}

describe("today's JKM statistics", () => {
  it("uses the official source, totals flood rows, and keeps the source timestamp and other types", async () => {
    const { read, fetchPage } = setup();
    const result = await read();
    expect(result).toMatchObject({
      status: "ok",
      districts: 6,
      centres: 18,
      people: 2245,
      updatedAt: "2026-11-17T05:10:00.000Z",
    });
    expect(result).toHaveProperty(
      "others",
      expect.arrayContaining([
        { type: "Tanah Runtuh", districts: 1 },
        { type: "Kebakaran", districts: 1 },
      ]),
    );
    if (result.status === "ok") expect(result.others).toHaveLength(2);
    expect(fetchPage).toHaveBeenCalledWith(
      sources.jkm_pps_url,
      expect.objectContaining({
        headers: { "User-Agent": sources.user_agent },
      }),
    );
  });

  it("shares concurrent reads and caches success for the configured duration", async () => {
    const { read, advance, fetchPage } = setup();
    await Promise.all([read(), read()]);
    advance(settings.cache_minutes * 60_000 - 1);
    await read();
    expect(fetchPage).toHaveBeenCalledTimes(1);
    advance(1);
    await read();
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it.each([
    [
      "rejection",
      async () => {
        throw new Error("offline");
      },
    ],
    ["HTTP 500", async () => new Response(null, { status: 500 })],
    [
      "missing table",
      async () => new Response("<p>Dikemaskini pada 17 Nov 2026, 01:10 PM</p>"),
    ],
  ])("caches %s for only one minute", async (_, fetchPage) => {
    const fixture = setup(vi.fn<typeof fetch>(fetchPage));
    expect(await fixture.read()).toEqual({ status: "unreachable" });
    fixture.advance(59_999);
    await fixture.read();
    expect(fixture.fetchPage).toHaveBeenCalledTimes(1);
    fixture.advance(1);
    await fixture.read();
    expect(fixture.fetchPage).toHaveBeenCalledTimes(2);
  });

  it("returns zero for a statistics table without flood rows", async () => {
    const noFlood = page.replaceAll(">Banjir<", ">Ribut<");
    const { read } = setup(
      vi.fn<typeof fetch>(async () => new Response(noFlood)),
    );
    expect(await read()).toMatchObject({
      status: "ok",
      districts: 0,
      centres: 0,
      people: 0,
    });
  });

  it("times out even when the response body never finishes", async () => {
    vi.useFakeTimers();
    try {
      const body = new ReadableStream();
      const { read, fetchPage } = setup(
        vi.fn<typeof fetch>(async () => new Response(body)),
      );
      const pending = read();
      await vi.advanceTimersByTimeAsync(settings.timeout_ms);
      expect(await pending).toEqual({ status: "unreachable" });
      expect(fetchPage.mock.calls[0][1]?.signal?.aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
