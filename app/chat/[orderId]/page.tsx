import { headers } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { VoiceReply } from "../../../components/chat/voice-reply";
import { Chat } from "../../../components/desk/chat";
import { DeskLoading } from "../../../components/desk/shared";
import { renderMessage, threadFor } from "../../../src/chat/thread";
import { openDb } from "../../../src/db";
import type { DeskOrder } from "../../../src/desk/board";
import type { Translate } from "../../../src/desk/format";
import { orderWithAudit } from "../../../src/orders/queries";
import { deskLocale } from "../../../src/desk/request";

type Props = { params: Promise<{ orderId: string }> };

function chatView(orderId: string, t: Translate): DeskOrder | undefined {
  const db = openDb();
  try {
    const id =
      orderId === "demo"
        ? db
            .prepare<[], { id: string }>(
              "SELECT id FROM orders WHERE status = 'awaiting_buyer' ORDER BY id LIMIT 1",
            )
            .get()?.id
        : orderId;
    if (id === undefined) return;
    const history = orderWithAudit(db, id);
    if (!history) return;
    const { order, audit } = history;
    const latest = audit.at(-1);
    const messages = threadFor(db, id).map((message) => {
      const text = renderMessage(message);
      const label =
        message.classifier_reason === "model unavailable"
          ? t("chat.rules_only")
          : "";
      return { ...message, text: [text, label].filter(Boolean).join(" · ") };
    });
    return {
      order,
      messages,
      action: latest?.action_taken ?? "deliver_as_normal",
      proposal: latest?.proposal ?? null,
      level: latest?.proposal.level ?? "watch",
      previousPromise:
        audit[0]?.order_before.promise_date ?? order.promise_date,
      at: latest?.at ?? order.created_at,
      records: [],
      rowid: 0,
    };
  } finally {
    db.close();
  }
}

async function Content({ params }: Props) {
  await connection();
  const { t } = await deskLocale();
  const result = await params
    .then(({ orderId }) => ({ row: chatView(orderId, t) }))
    .catch(() => null);
  if (!result)
    return (
      <main className="chat-page" role="alert">
        {t("state.error")}
      </main>
    );
  const publicRequest = (await headers()).get("x-redah-public") === "1";
  return (
    <>
      <Chat
        {...result}
        t={t}
        voice={result.row && <VoiceReply orderId={result.row.order.id} />}
      />
      {publicRequest && result.row && (
        <div className="chat-page">
          <Link href="/try" prefetch={false} className="underline">
            {t("try.back")}
          </Link>
        </div>
      )}
    </>
  );
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<DeskLoading />}>
      <Content params={params} />
    </Suspense>
  );
}
