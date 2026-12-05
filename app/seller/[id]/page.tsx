import { connection } from "next/server";
import { Suspense } from "react";
import { Seller } from "../../../components/desk/seller";
import { DeskLoading } from "../../../components/desk/shared";
import { liveDesk } from "../../../src/desk/live";
import { deskLocale } from "../../../src/desk/request";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ embed?: string; order?: string }>;
};

async function Content({ params, searchParams }: Props) {
  await connection();
  const { locale, t } = await deskLocale();
  const result = await Promise.all([params, searchParams])
    .then(async ([{ id }, query]) => {
      const snapshot = await liveDesk(undefined, undefined, query.order);
      const demoOrder =
        id === "demo" &&
        snapshot.orders.find(({ action }) => action !== "deliver_as_normal");
      return {
        id: demoOrder ? demoOrder.order.seller_id : id,
        snapshot,
        framed: query.embed === "1",
        followed: query.order,
      };
    })
    .catch(() => null);
  if (!result)
    return (
      <main className="desk-shell" role="alert">
        {t("state.error")}
      </main>
    );
  return <Seller {...result} locale={locale} t={t} />;
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DeskLoading />}>
      <Content {...props} />
    </Suspense>
  );
}
