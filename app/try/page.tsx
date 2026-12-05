import Link from "next/link";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { Button } from "../../components/ui/button";
import { renderStoredTemplate, templateFields } from "../../src/chat/templates";
import { fill } from "../../src/desk/format";
import { deskLocale } from "../../src/desk/request";
import { readPublicConfig } from "../../src/public/config";
import { tryCookie, validVisitorId } from "../../src/public/cookie";
import { visitorParcel } from "../../src/public/parcel";
import "./try.css";

async function TryParcel() {
  await connection();
  const settings = readPublicConfig();
  const { locale, t } = await deskLocale();
  const visitor = (await cookies()).get(tryCookie)?.value;
  const parcel = validVisitorId(visitor)
    ? visitorParcel(visitor, settings)
    : null;

  return (
    <main className="try-page">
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
    </main>
  );
}

function ParcelDetails({
  parcel: { order, record },
  locale,
  t,
}: {
  parcel: NonNullable<ReturnType<typeof visitorParcel>>;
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
