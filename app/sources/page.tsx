import { readFile } from "node:fs/promises";
import { connection } from "next/server";
import { Suspense } from "react";
import { DeskLoading } from "../../components/desk/shared";
import { Tape } from "../../components/floor/tape";
import { deskLocale } from "../../src/desk/request";
import { feedRows, type Feed } from "../../src/feeds/list";
import type { RegistryEntry } from "../../src/lib/types";

type Props = {
  searchParams: Promise<{ embed?: string | string[] }>;
};

async function Sources({ searchParams }: Props) {
  await connection();
  const [{ locale, t }, { embed }, feedsJson, registryJson] = await Promise.all(
    [
      deskLocale(),
      searchParams,
      readFile("config/feeds.json", "utf8"),
      readFile("config/playbooks.json", "utf8"),
    ],
  );
  const feeds: Feed[] = JSON.parse(feedsJson);
  const registry: RegistryEntry[] = JSON.parse(registryJson);
  const { groups, counts } = feedRows(feeds, registry);
  const parts = t("feeds.title")
    .split(/<b>(.*?)<\/b>/g)
    .map((text, index) => ({ text, stress: index % 2 === 1 }));
  const lead = t("feeds.lead")
    .replace("{reads}", String(counts.reads))
    .replace("{notice}", String(counts.notice))
    .replace("{not_yet}", String(counts.not_yet));

  return (
    <main className="desk-shell min-h-dvh bg-paper text-foreground max-sm:[--desk-margin:16px]">
      {embed !== "1" && <Tape parts={parts} size="desk" />}
      <div className="max-w-5xl">
        <p className="mt-4 mb-6 max-w-3xl text-base">{lead}</p>
        {groups.map(({ group, rows }) => (
          <section key={group} className="mb-5">
            <h2 className="border-border border-b pb-1 font-display text-[23px] font-extrabold tracking-[0.04em] uppercase">
              {t(`feeds.group.${group}`)}
            </h2>
            <ul className="desk-ruled">
              {rows.map((row) => {
                const status =
                  row.status === "notice"
                    ? row.playbookEnabled
                      ? "notice_on"
                      : "notice_off"
                    : row.status;
                return (
                  <li
                    key={row.url}
                    className="grid gap-x-4 text-[15px] sm:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)]"
                  >
                    <strong className="font-display font-extrabold uppercase">
                      {row.agency}
                    </strong>
                    <a
                      href={row.url}
                      target="_blank"
                      rel="noreferrer"
                      className="w-fit underline underline-offset-2"
                    >
                      {locale === "ms" ? row.name_ms : row.name_en}
                    </a>
                    <span>{t(`feeds.status.${status}`)}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <p className="max-w-3xl text-sm text-ink-3">{t("feeds.note")}</p>
      </div>
    </main>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DeskLoading />}>
      <Sources {...props} />
    </Suspense>
  );
}
