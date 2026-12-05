import { readFileSync } from "node:fs";
import { join } from "node:path";

export * from "./story";

export function riderAvailable(
  filename = join(process.cwd(), "config", "rider.json"),
) {
  try {
    // Card H's flag can be added or changed after the app is built.
    const config: unknown = JSON.parse(
      readFileSync(/* turbopackIgnore: true */ filename, "utf8"),
    );
    return (
      typeof config === "object" &&
      config !== null &&
      "stage_phone" in config &&
      config.stage_phone === true
    );
  } catch (error) {
    if (error instanceof SyntaxError) return false;
    if (error instanceof Error && "code" in error && error.code === "ENOENT")
      return false;
    throw error;
  }
}
