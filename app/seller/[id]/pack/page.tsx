import { Suspense } from "react";
import { Button } from "../../../../components/ui/button";
import { DeskLoading } from "../../../../components/desk/shared";
import {
  loadPack,
  packDocument,
  parsePackPeriod,
} from "../../../../src/desk/pack";
import { deskLocale } from "../../../../src/desk/request";
import { PackDocument } from "./document";
import styles from "./pack.module.css";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
};

async function Content({ params, searchParams }: Props) {
  const [{ id }, query, { locale, t }] = await Promise.all([
    params,
    searchParams,
    deskLocale(),
  ]);
  const period = parsePackPeriod(query);
  if (!period)
    return (
      <main className={styles.shell} role="alert">
        {t("pack.invalid_period")}
      </main>
    );

  let document;
  let bounds;
  try {
    const pack = loadPack(id, period);
    bounds = new URLSearchParams({ from: pack.from, to: pack.to });
    document = packDocument(pack, locale);
  } catch {
    return (
      <main className={styles.shell} role="alert">
        {t("pack.error")}
      </main>
    );
  }

  return (
    <main className={styles.shell}>
      <nav className={styles.controls}>
        <Button asChild>
          <a
            href={`/api/seller/${encodeURIComponent(id)}/pack.md?${bounds}`}
            download
          >
            {t("pack.download_md")}
          </a>
        </Button>
      </nav>
      <PackDocument document={document} />
    </main>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DeskLoading />}>
      <Content {...props} />
    </Suspense>
  );
}
