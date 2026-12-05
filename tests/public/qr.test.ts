import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import QRCode from "qrcode";
import { expect, it, vi } from "vitest";
import { GET } from "../../app/api/public/qr/route";

const settings = vi.hoisted(() => ({ url_file: "" }));
vi.mock("../../src/public/config", () => ({
  readPublicConfig: () => settings,
}));
vi.mock("next/server", () => ({ connection: vi.fn() }));

it("serves a fresh QR for the try URL only while a link is available", async () => {
  const folder = mkdtempSync(join(tmpdir(), "redah-qr-"));
  settings.url_file = join(folder, "url.txt");
  try {
    expect((await GET()).status).toBe(404);
    writeFileSync(settings.url_file, " \n");
    expect((await GET()).status).toBe(404);
    writeFileSync(settings.url_file, "https://judges.example/\n");
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-type")).toContain("image/svg+xml");
    expect(await response.text()).toBe(
      await QRCode.toString("https://judges.example/try", { type: "svg" }),
    );
    rmSync(settings.url_file);
    expect((await GET()).status).toBe(404);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
