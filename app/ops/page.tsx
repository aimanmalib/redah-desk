import { connection } from "next/server";
import { Suspense } from "react";
import { Ops } from "../../components/desk/ops";
import { DeskLoading } from "../../components/desk/shared";
import { fixtureDesk } from "../../src/desk/_fixtures";
import { deskLocale } from "../../src/desk/request";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function Content({ searchParams }: Props) {
  await connection();
  const { locale, t } = await deskLocale();
  const result = await searchParams
    .then((params) => ({
      query: Object.fromEntries(
        Object.entries(params).map(([key, value]) => [
          key,
          Array.isArray(value) ? value[0] : value,
        ]),
      ),
      snapshot: fixtureDesk(),
    }))
    .catch(() => null);
  if (!result)
    return (
      <main className="desk-shell" role="alert">
        {t("state.error")}
      </main>
    );
  return <Ops {...result} locale={locale} t={t} />;
}

export default function Page({ searchParams }: Props) {
  return (
    <Suspense fallback={<DeskLoading />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
