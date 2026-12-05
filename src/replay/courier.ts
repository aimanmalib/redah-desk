import { createHash } from "node:crypto";
import type config from "../../config/sim.json";
import type { Level } from "../lib/types";

export type Courier = Omit<typeof config, "scenario" | "sensitivity_factors">;

export function seededDraw(
  seed: number,
  orderId: string,
  at: string,
  purpose: "attempt" | "reply" | "relocate",
): number {
  const digest = createHash("sha256")
    .update(JSON.stringify([seed, orderId, at, purpose]))
    .digest();
  return digest.readUInt32BE(0) / 2 ** 32;
}

export function attemptFails(
  courier: Courier,
  level: Level | undefined,
  redirected: boolean,
  draw: number,
): boolean {
  if (redirected) return draw >= courier.redirect_success_probability;
  const risk = level === "danger" || level === "warning" ? level : "normal";
  return draw < courier.failure_probability[risk];
}
