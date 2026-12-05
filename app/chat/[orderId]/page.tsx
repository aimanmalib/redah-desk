import { connection } from "next/server";
import { Suspense } from "react";
import { Chat } from "../../../components/desk/chat";
import { DeskLoading } from "../../../components/desk/shared";
import { fixtureOrder } from "../../../src/desk/_fixtures";
import { deskLocale } from "../../../src/desk/request";

type Props = { params: Promise<{ orderId: string }> };

async function Content({ params }: Props) {
  await connection();
  const { t } = await deskLocale();
  const result = await params
    .then(({ orderId }) => ({ row: fixtureOrder(orderId) }))
    .catch(() => null);
  if (!result)
    return (
      <main className="chat-page" role="alert">
        {t("state.error")}
      </main>
    );
  return <Chat {...result} t={t} />;
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<DeskLoading />}>
      <Content params={params} />
    </Suspense>
  );
}
