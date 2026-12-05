import type { ReactNode } from "react";
import { Skeleton } from "../ui/skeleton";
import type { Level } from "../../src/lib/types";
import type { Translate } from "../../src/desk/format";

export function DeskLoading() {
  return (
    <main aria-busy="true" className="desk-shell grid gap-4 py-8">
      <Skeleton className="h-20 w-3/4" />
      <Skeleton className="h-64 w-full" />
    </main>
  );
}

export function Panel({
  id,
  title,
  children,
  className = "",
}: {
  id?: string;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`desk-panel ${className}`}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function LevelChip({ level, t }: { level: Level; t: Translate }) {
  return (
    <span className={`level-chip level-${level}`}>{t(`level.${level}`)}</span>
  );
}
