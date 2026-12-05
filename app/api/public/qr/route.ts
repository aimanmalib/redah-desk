import { readFile } from "node:fs/promises";
import { connection } from "next/server";
import QRCode from "qrcode";
import { readPublicConfig } from "../../../../src/public/config";

export async function GET() {
  await connection();
  const { url_file } = readPublicConfig();
  const headers = { "Cache-Control": "no-store" };
  const link = await readFile(url_file, "utf8").catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return "";
      throw error;
    },
  );
  const url = URL.parse(link.trim());
  if (!url || !["https:", "http:"].includes(url.protocol))
    return new Response(null, { status: 404, headers });

  const svg = await QRCode.toString(new URL("/try", url).href, { type: "svg" });
  return new Response(svg, {
    headers: { ...headers, "Content-Type": "image/svg+xml; charset=utf-8" },
  });
}
