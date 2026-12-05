import { readFile } from "node:fs/promises";
import { join } from "node:path";
import site from "../../config/site.json";

export const floor = "#ebe6d8";
export const paper = "#fffefb";
export const ink = "#141414";
export const secondaryInk = "#45433d";

export const wordmark = site.name.toUpperCase();
export const descriptionLines = site.description.split(/(?<=\.) /);
export const credit = "Built with Codex on 5 December 2026, Kuala Lumpur";

export async function loadDisplayFont() {
  return {
    name: "Barlow Condensed",
    weight: 800 as const,
    data: await readFile(
      join(
        process.cwd(),
        "node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff",
      ),
    ),
  };
}

export async function loadBodyFont() {
  return {
    name: "Barlow",
    weight: 500 as const,
    data: await readFile(
      join(
        process.cwd(),
        "node_modules/@fontsource/barlow/files/barlow-latin-500-normal.woff",
      ),
    ),
  };
}
