import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type Locale = "en" | "ms";
export type Dictionary = Record<string, string>;
export const defaultLocale: Locale = "en";
export const localeCookie = "redah_locale";

export function getDictionary(locale: Locale): Dictionary {
  const directory =
    locale === "ms"
      ? join(process.cwd(), "locales", "ms")
      : join(process.cwd(), "locales", "en");
  return Object.assign(
    {},
    ...readdirSync(directory)
      .filter((file) => file.endsWith(".json"))
      .sort()
      .map((file) => JSON.parse(readFileSync(join(directory, file), "utf8"))),
  );
}

export function t(key: string, locale: Locale = defaultLocale): string {
  return getDictionary(locale)[key] ?? key;
}
