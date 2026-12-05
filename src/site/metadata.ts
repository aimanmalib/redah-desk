import type { Metadata } from "next";
import site from "../../config/site.json";
import { t } from "../lib/i18n";

const title = t("app.name");

export const siteMetadata = {
  title,
  description: t("app.tagline"),
  metadataBase: new URL(site.url),
  applicationName: site.name,
  openGraph: {
    type: "website",
    siteName: site.name,
    title,
    description: site.description,
    locale: "en_MY",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description: site.description,
  },
} satisfies Metadata;
