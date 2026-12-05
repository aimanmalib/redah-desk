"use client";

import { useLocale } from "./locale-provider";

export function PlaceholderPage({ title }: { title: string }) {
  const { t } = useLocale();
  return (
    <main className="space-y-2 p-4">
      <h1 className="text-2xl font-bold">{t(title)}</h1>
      <p>{t("state.empty")}</p>
    </main>
  );
}
