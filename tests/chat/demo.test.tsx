import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderToReadableStream } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Page from "../../app/chat/[orderId]/page";
import { openDb } from "../../src/db";
import type { DeskOrder } from "../../src/desk/board";
import { order } from "../engine/fixtures";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => new Headers(),
}));
vi.mock("../../components/chat/voice-reply", () => ({
  VoiceReply: () => null,
}));
vi.mock("../../components/desk/chat", () => ({
  Chat: ({ row }: { row?: DeskOrder }) => (
    <div data-order={row?.order.id ?? ""} />
  ),
}));

async function renderOrder(orderId: string) {
  const stream = await renderToReadableStream(
    <Page params={Promise.resolve({ orderId })} />,
  );
  return new Response(stream).text();
}

it("opens the first waiting thread on each demo request and keeps direct order links", async () => {
  const directory = await mkdtemp(join(tmpdir(), "redah-chat-demo-"));
  const filename = join(directory, "chat.db");
  vi.stubEnv("REDAH_DB_PATH", filename);
  const db = openDb(filename);
  try {
    const insert = db.prepare(`
      INSERT INTO orders (
        id, seller_id, buyer_id, buyer_name, buyer_lang, buyer_phone_masked,
        address, hub_id, items_summary, value_rm, cod, status, promise_date,
        dispatched_at, created_at
      ) VALUES (
        @id, @seller_id, @buyer_id, @buyer_name, @buyer_lang, @buyer_phone_masked,
        @address, @hub_id, @items_summary, @value_rm, @cod, @status, @promise_date,
        @dispatched_at, @created_at
      )
    `);
    for (const id of ["c", "a", "b"]) {
      insert.run({
        ...order,
        id,
        address: JSON.stringify(order.address),
        cod: Number(order.cod),
        status: id === "a" ? "held" : "awaiting_buyer",
      });
    }

    expect(await renderOrder("demo")).toContain('data-order="b"');
    expect(await renderOrder("a")).toContain('data-order="a"');
    expect(await renderOrder("missing")).toContain('data-order=""');

    db.prepare("UPDATE orders SET status = 'held' WHERE id = 'b'").run();
    expect(await renderOrder("demo")).toContain('data-order="c"');
    db.prepare("UPDATE orders SET status = 'held' WHERE id = 'c'").run();
    expect(await renderOrder("demo")).toContain('data-order=""');
  } finally {
    db.close();
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});
