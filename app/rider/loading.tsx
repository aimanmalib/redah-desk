"use client";

import { useLocale } from "../../components/locale-provider";
import { Skeleton } from "../../components/ui/skeleton";

export function RiderLoading() {
  const { t } = useLocale();
  return (
    <main className="rider-shell" aria-busy="true">
      <p role="status">{t("state.loading")}</p>
      <Skeleton className="h-24 w-full" />
    </main>
  );
}

export default RiderLoading;
