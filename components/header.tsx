"use client";

import Link from "next/link";
import { setLocale } from "../app/locale-actions";
import type { DataMode } from "../src/lib/clock";
import { useLocale } from "./locale-provider";

export function Header({
  mode,
  demoNow,
  offlineModel,
}: {
  mode: DataMode;
  demoNow: string;
  offlineModel: boolean;
}) {
  const { locale, t } = useLocale();
  const time = new Intl.DateTimeFormat(locale === "ms" ? "ms-MY" : "en-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(demoNow));
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b p-4">
      <Link href="/ops" className="text-3xl font-extrabold">
        {t("app.name")}
      </Link>
      <nav className="flex flex-wrap gap-3">
        <Link href="/ops">{t("nav.ops")}</Link>
        <Link href="/seller/demo">{t("nav.seller")}</Link>
        <Link href="/chat/demo">{t("nav.chat")}</Link>
      </nav>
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
        <button
          className="cursor-pointer border px-2"
          name="locale"
          value={locale === "en" ? "ms" : "en"}
          type="submit"
        >
          {t("locale.toggle")}
        </button>
      </form>
    </header>
  );
}
