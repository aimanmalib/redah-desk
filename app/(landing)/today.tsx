import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { connection } from "next/server";
import { CountUp } from "../../components/count-up";
import { fill } from "../../src/desk/format";
import { deskLocale } from "../../src/desk/request";
import type { Locale } from "../../src/lib/i18n";
import { readToday, type TodaySettings } from "../../src/landing/today";

const deps = {
  fetch: (url: RequestInfo | URL, init?: RequestInit) => fetch(url, init),
  now: () => performance.now(),
};
const todayKeys = ["centres", "districts", "people"] as const;

export function TodaySkeleton() {
  return (
    <div className="landing-today landing-today-skeleton" aria-hidden="true" />
  );
}

function updateTime(at: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === "ms" ? "ms-MY" : "en-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(at));
}

export async function TodayStrip() {
  await connection();
  const config = await readFile(
    join(process.cwd(), "config", "landing.json"),
    "utf8",
  );
  const { today }: { today: TodaySettings } = JSON.parse(config);
  if (!today.enabled) return null;

  const [{ locale, t }, result] = await Promise.all([
    deskLocale(),
    readToday(deps, today),
  ]);
  const time =
    result.status === "ok" ? updateTime(result.updatedAt, locale) : null;
  const others =
    result.status === "ok"
      ? result.others.map(({ type, districts }) => {
          const name = type.toLowerCase();
          const key = `landing.today.type.${name.replace(/\s+/g, "_")}`;
          const label = t(key);
          return `${label === key ? name : label} ${districts}`;
        })
      : [];

  return (
    <section className="landing-today" aria-labelledby="landing-today-title">
      <div>
        <h2 id="landing-today-title">{t("landing.today.title")}</h2>
        {time && (
          <p className="landing-today-updated">
            {fill(t("landing.today.updated"), { time })}
          </p>
        )}
      </div>
      <div className="landing-today-reading">
        {result.status === "unreachable" ? (
          <p>{t("landing.today.unreachable")}</p>
        ) : todayKeys.every((key) => result[key] === 0) ? (
          <p>{t("landing.today.none")}</p>
        ) : (
          <dl className="landing-today-counts">
            {todayKeys.map((key) => (
              <div key={key}>
                <dt>{t(`landing.today.${key}`)}</dt>
                <dd>
                  <CountUp value={result[key]} />
                </dd>
              </div>
            ))}
          </dl>
        )}
        {others.length > 0 && (
          <p className="landing-today-others">
            {fill(t("landing.today.others"), { list: others.join(", ") })}
          </p>
        )}
      </div>
      <p className="landing-today-source">{t("landing.today.source")}</p>
    </section>
  );
}
