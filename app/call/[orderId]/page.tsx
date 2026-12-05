import { headers } from "next/headers";
import { Suspense } from "react";
import { connection } from "next/server";
import { CallPhone } from "@/components/call/phone";
import { openDb } from "@/src/db";
import { callDetails } from "@/src/call/session";
import { getDictionary } from "@/src/lib/i18n";
import "./phone.css";

interface Props {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ lang?: string; embed?: string; preview?: string }>;
}

async function Phone({ params, searchParams }: Props) {
  await connection();
  const { orderId } = await params;
  const { lang, embed, preview } = await searchParams;
  const db = openDb();
  try {
    const { locale, available } = callDetails(db, orderId, lang);
    const words = Object.fromEntries(
      Object.entries(getDictionary(locale)).filter(
        ([key]) => key.startsWith("call.") || key.startsWith("lang."),
      ),
    );
    const activePreview =
      available && process.env.REDAH_FAKE_MODEL === "1" && preview === "active";
    const publicRequest = (await headers()).get("x-redah-public") === "1";
    return (
      <CallPhone
        key={`${orderId}:${locale}`}
        orderId={orderId}
        locale={locale}
        embed={embed === "1"}
        available={available}
        words={words}
        backLabel={
          publicRequest ? getDictionary(locale)["try.back"] : undefined
        }
        previewCaption={activePreview ? words["call.preview_agent"] : undefined}
      />
    );
  } finally {
    db.close();
  }
}

export default function CallPage(props: Props) {
  return (
    <Suspense>
      <Phone {...props} />
    </Suspense>
  );
}
