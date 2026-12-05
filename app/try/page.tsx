import Link from "next/link";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { Refresh } from "../../components/desk/runtime";
import { Stamp } from "../../components/floor/stamp";
import { Button } from "../../components/ui/button";
import { renderStoredTemplate, templateFields } from "../../src/chat/templates";
import { fill, type Translate } from "../../src/desk/format";
import { deskLocale } from "../../src/desk/request";
import { readPublicConfig } from "../../src/public/config";
import { tryCookie, validVisitorId } from "../../src/public/cookie";
import { visitorNote } from "../../src/public/note";
import { visitorParcel } from "../../src/public/parcel";
import "./try.css";

async function TryParcel() {
  await connection();
  const settings = readPublicConfig();
  const { locale, t } = await deskLocale();
  const visitor = (await cookies()).get(tryCookie)?.value;
  const parcel = validVisitorId(visitor)
    ? await visitorParcel(visitor, settings)
    : null;

  const done = parcel && visitorNote(parcel.rows, parcel.order.id, t);

  return (
    <main className="try-page">
      <Refresh />
      <h1 className="try-title">{t("try.title")}</h1>
      {parcel ? (
        <section className="try-panel">
          <h2 className="try-item">{parcel.order.items_summary}</h2>
          <ParcelDetails parcel={parcel} locale={locale} t={t} />
          <div className="try-actions">
            {settings.call && (
              <Button asChild className="try-action">
                <Link
                  prefetch={false}
                  href={`/call/${encodeURIComponent(parcel.order.id)}?lang=${locale}`}
                >
                  {t("try.call")}
                </Link>
              </Button>
            )}
            <Button
              asChild
              variant={settings.call ? "outline" : "default"}
              className="try-action"
            >
              <Link
                prefetch={false}
                href={`/chat/${encodeURIComponent(parcel.order.id)}`}
              >
                {t("try.chat")}
              </Link>
            </Button>
          </div>
        </section>
      ) : (
        <p className="try-panel">{t("try.taken")}</p>
      )}
      {done && <ParcelNote done={done} t={t} />}
    </main>
  );
}

function ParcelNote({
  done,
  t,
}: {
  done: NonNullable<ReturnType<typeof visitorNote>>;
  t: Translate;
}) {
  return (
    <section className="try-panel" aria-labelledby="try-done">
      <h2 className="try-item" id="try-done">
        {t("try.done.title")}
      </h2>
      <ol className="try-log font-mono">
        {done.lines.map((line, index) => (
          <li key={line.key}>
            <span className="font-bold">
              {line.time !== done.lines[index - 1]?.time ? line.time : ""}
            </span>
            <span>{line.text}</span>
          </li>
        ))}
      </ol>
      <Stamp>{done.stamp}</Stamp>
      {done.lane && (
        <p className="try-look">
          {fill(t("try.done.look"), { lane: done.lane })}
        </p>
      )}
    </section>
  );
}

function ParcelDetails({
  parcel: { order, record },
  locale,
  t,
}: {
  parcel: NonNullable<Awaited<ReturnType<typeof visitorParcel>>>;
  locale: Awaited<ReturnType<typeof deskLocale>>["locale"];
  t: Awaited<ReturnType<typeof deskLocale>>["t"];
}) {
  const disruption = record ? t(`type.${record.type}`) : t("try.disruption");
  const hub = order.hub_id
    .replace(/^hub-/, "")
    .replaceAll("-", " ")
    .toUpperCase();
  return (
    <>
      <p className="try-hub">{fill(t("try.hub"), { hub })}</p>
      <p className="try-district">{order.address.district}</p>
      <p className="try-signal">
        {record
          ? fill(t("try.signal"), {
              type: disruption,
              level: t(`level.${record.level}`),
            })
          : t("try.no_warning")}
      </p>
      <p className="try-question">
        {renderStoredTemplate("ask_still_here", locale, {
          ...templateFields(order),
          disruption: disruption.toLowerCase(),
        })}
      </p>
    </>
  );
}

export default function TryPage() {
  return (
    <Suspense>
      <TryParcel />
    </Suspense>
  );
}
