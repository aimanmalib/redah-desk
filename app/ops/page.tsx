import { connection } from "next/server";
import { Suspense } from "react";
import { Ops, OpsCompiler } from "../../components/desk/ops";
import { DeskLoading } from "../../components/desk/shared";
import { liveCompiler, liveDesk } from "../../src/desk/live";
import { deskLocale } from "../../src/desk/request";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function Content({ searchParams }: Props) {
  await connection();
  const { locale, t } = await deskLocale();
  const result = await searchParams
    .then(async (params) => {
      const query = Object.fromEntries(
        Object.entries(params).map(([key, value]) => [
          key,
          Array.isArray(value) ? value[0] : value,
        ]),
      );
      if (query.only === "compiler")
        return (
          <OpsCompiler query={query} snapshot={await liveCompiler(query.run)} />
        );
      return (
        <Ops
          query={query}
          snapshot={await liveDesk(query.run, query.at, query.order)}
          locale={locale}
          t={t}
        />
      );
    })
    .catch((error: unknown) => {
      console.error(error);
      return null;
    });
  if (!result)
    return (
      <main className="desk-shell" role="alert">
        {t("state.error")}
      </main>
    );
  return result;
}

export default function Page({ searchParams }: Props) {
  return (
    <Suspense fallback={<DeskLoading />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
