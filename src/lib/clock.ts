import config from "../../config/clock.json";

export type DataMode = "recorded" | "live";
let override: Date | null = null;

export function mode(): DataMode {
  if (process.env.REDAH_OFFLINE === "1") return "recorded";
  if (process.env.REDAH_OFFLINE === "0") return "live";
  return config.mode === "live" ? "live" : "recorded";
}

export function now(): Date {
  if (override) return new Date(override);
  return mode() === "recorded" ? new Date(config.demo_now) : new Date();
}

export function setNow(value: Date | string | null): void {
  override = value === null ? null : new Date(value);
}
