import { isIP } from "node:net";
import type { PublicConfig } from "./config";

const hourMs = 60 * 60 * 1000;
const readOnlyPages = new Set([
  "/built",
  "/sources",
  "/exercise",
  "/evals",
  "/deck",
  "/icon",
  "/apple-icon",
  "/opengraph-image",
  "/favicon.ico",
]);
let callStarts: number[] = [];

export function requestHost(headers: Headers): string {
  return headers.get("x-forwarded-host") ?? headers.get("host") ?? "";
}

function isLocalHost(host: string): boolean {
  const name = /^(\[[\da-f:.]+\]|[a-z\d.-]+)(?::\d+)?$/i
    .exec(host)?.[1]
    ?.toLowerCase();
  if (name === "localhost" || name === "127.0.0.1" || name === "[::1]")
    return true;
  if (!name) return false;
  if (isIP(name) === 4) {
    const [first, second] = name.split(".").map(Number);
    return (
      first === 10 ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168)
    );
  }
  return (
    name.startsWith("[") &&
    isIP(name.slice(1, -1)) === 6 &&
    /^\[f[cd]/.test(name)
  );
}

export function isPublicRequest(headers: Headers): boolean {
  return headers.has("cf-connecting-ip") || !isLocalHost(requestHost(headers));
}

export function tryLocation(headers: Headers): URL | undefined {
  const host = requestHost(headers);
  const scheme = headers.get("x-forwarded-proto") ?? "http";
  if (
    !/^(https?)$/.test(scheme) ||
    !/^(\[[\da-f:.]+\]|[a-z\d.-]+)(?::\d+)?$/i.test(host)
  )
    return;
  return URL.parse(`${scheme}://${host}/try`) ?? undefined;
}

function inPool(segment: string, settings: PublicConfig): boolean {
  try {
    const id = decodeURIComponent(segment);
    return !/[\/\\]/.test(id) && settings.orders.includes(id);
  } catch {
    return false;
  }
}

export function publicPathAllowed(
  path: string,
  method: string,
  settings: PublicConfig,
): boolean {
  const read = method === "GET" || method === "HEAD";
  if (path === "/" || path === "/try") return read || method === "POST";
  if (readOnlyPages.has(path)) return read;
  if (
    path === "/api/replay/latest" ||
    /^\/api\/call\/sample\/[^/]+$/.test(path)
  )
    return method === "GET";
  if (path.startsWith("/api/public/")) return true;
  if (
    path.startsWith("/_next/") ||
    /^\/(?:fonts|icons)\//.test(path) ||
    /^\/[^/]+\.(?:ico|woff2?|ttf|otf)$/.test(path)
  )
    return read;

  const page = /^\/(chat|call)\/([^/]+)$/.exec(path);
  if (page)
    return (
      (read || method === "POST") &&
      (page[1] === "chat" || settings.call) &&
      inPool(page[2], settings)
    );

  const chat = /^\/api\/chat\/([^/]+)(\/voice)?$/.exec(path);
  if (chat)
    return (
      (method === "POST" || (!chat[2] && read)) && inPool(chat[1], settings)
    );

  const call = /^\/api\/call\/([^/]+)\/(session|answer)$/.exec(path);
  return Boolean(
    call &&
    method === "POST" &&
    (call[2] === "answer" || settings.call) &&
    inPool(call[1], settings),
  );
}

export function takeCallSlot(limit: number): boolean {
  const at = performance.now();
  callStarts = callStarts.filter((start) => at - start < hourMs);
  if (callStarts.length >= limit) return false;
  callStarts.push(at);
  return true;
}
