"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { setLocale } from "../app/locale-actions";
import type { DataMode } from "../src/lib/clock";
import { useLocale } from "./locale-provider";

export function Header({
  mode,
  demoNow,
  offlineModel,
  publicView,
}: {
  mode: DataMode;
  demoNow: string;
  offlineModel: boolean;
  publicView?: boolean;
}) {
  const { locale, t } = useLocale();
  const query = useSearchParams();
  const pathname = usePathname();
  const time = new Intl.DateTimeFormat(locale === "ms" ? "ms-MY" : "en-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(demoNow));
  if (query.get("embed") === "1") return null;
  const followed = query.get("order") ?? "demo";
  return (
    <header className="desk-header">
      {publicView ? (
        <strong className="wordmark">{t("app.name")}</strong>
      ) : (
        <>
          <Link href="/ops" className="wordmark">
            {t("app.name")}
          </Link>
          <nav className="flex flex-wrap gap-3">
            <Link
              href="/ops"
              aria-current={pathname === "/ops" ? "page" : undefined}
            >
              {t("nav.ops")}
            </Link>
            <Link
              href="/seller/demo"
              aria-current={
                pathname.startsWith("/seller/") ? "page" : undefined
              }
            >
              {t("nav.seller")}
            </Link>
            <Link
              href={`/chat/${encodeURIComponent(followed)}`}
              aria-current={pathname.startsWith("/chat/") ? "page" : undefined}
            >
              {t("nav.chat")}
            </Link>
          </nav>
        </>
      )}
      {mode === "recorded" ? (
        <span title={t("header.data_recorded.title")}>
          {t("header.data_recorded").replace("{time}", time)}
        </span>
      ) : (
        <span>{t("header.data_live")}</span>
      )}
      <span title={t("header.orders_synthetic.title")}>
        {t("header.orders_synthetic")}
      </span>
      {offlineModel && <span>{t("header.model_offline")}</span>}
      <form action={setLocale}>
        {(["ms", "en"] as const).map((choice) => (
          <button
            key={choice}
            name="locale"
            value={choice}
            type="submit"
            aria-pressed={locale === choice}
            aria-label={t(`lang.${choice}`)}
          >
            {choice === "ms" ? "BM" : "EN"}
          </button>
        ))}
      </form>
    </header>
  );
}
