import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import site from "../../config/site.json";
import { siteMetadata } from "../../src/site/metadata";

describe("site metadata", () => {
  it("uses the configured HTTPS origin for social previews", () => {
    expect(new URL(site.url).protocol).toBe("https:");
    expect(siteMetadata.metadataBase?.origin).toBe(site.url);
    expect(siteMetadata.openGraph?.description).toBe(site.description);
    expect(siteMetadata.twitter).toMatchObject({
      card: "summary_large_image",
      description: site.description,
    });
  });

  it.each(["opengraph-image", "icon", "apple-icon"])(
    "provides the %s file-based image route",
    (route) => {
      expect(existsSync(join(process.cwd(), "app", `${route}.tsx`))).toBe(true);
    },
  );
});
