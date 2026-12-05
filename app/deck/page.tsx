import { connection } from "next/server";
import { Suspense } from "react";
import { DeskLoading } from "../../components/desk/shared";
import { deckFacts } from "../../src/deck/facts";
import { deskLocale } from "../../src/desk/request";
import { DeckNav } from "./deck-nav";
import { DeckSlides, slideCount } from "./slides";
import "./deck.css";

type Props = {
  searchParams: Promise<{ slide?: string | string[] }>;
};

async function DeckContent({ searchParams }: Props) {
  await connection();
  const [{ slide }, facts, { t }] = await Promise.all([
    searchParams,
    deckFacts(),
    deskLocale(),
  ]);
  const raw = Array.isArray(slide) ? slide[0] : slide;
  const requested = Math.trunc(Number(raw));
  const initial = Number.isFinite(requested)
    ? Math.min(slideCount, Math.max(1, requested))
    : 1;
  return (
    <main className="deck">
      <DeckSlides facts={facts} t={t} />
      <DeckNav initial={initial} count={slideCount} />
    </main>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DeskLoading />}>
      <DeckContent {...props} />
    </Suspense>
  );
}
