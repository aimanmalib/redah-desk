import { createHash } from "node:crypto";
import sources from "../../config/sources.json";

export const hourMs = 60 * 60 * 1000;

export function signalId(...parts: (string | null)[]): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

export function malaysiaTime(value: string): string | null {
  const timestamp = Date.parse(`${value}+08:00`);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

export function numeric(value: string): number | null {
  if (!value.trim()) return null;
  const number = Number(value.replaceAll(",", ""));
  return Number.isFinite(number) ? number : null;
}

export async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { "user-agent": sources.user_agent },
    signal: AbortSignal.timeout(sources.fetch_timeout_ms),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`);
  return response.text();
}
