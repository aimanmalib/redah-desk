import Image from "next/image";
import deskPhoto from "../../docs/screens/desk.png";
import type { CSSProperties, ReactNode } from "react";
import { Tape } from "../../components/floor/tape";
import type { deckFacts } from "../../src/deck/facts";
import { DeckQr } from "./deck-qr";

type Facts = Awaited<ReturnType<typeof deckFacts>>;
type Translate = (key: string) => string;
type SlideProps = { facts: Facts; t: Translate };

export const slideCount = 10;

function Slide({ title, children }: { title: string; children: ReactNode }) {
  const parts = title.split(/<b>(.*?)<\/b>/g).map((text, index) => ({
    text,
    stress: index % 2 === 1,
  }));
  return (
    <section className="deck-slide">
      <Tape size="hero" parts={parts} />
      <div className="deck-roll">{children}</div>
    </section>
  );
}

function Figure({
  value,
  label,
}: {
  value: number | null | undefined;
  label: string;
}) {
  if (value == null) return null;
  return (
    <span className="deck-figure">
      <strong>{value}</strong> <span>{label}</span>
    </span>
  );
}

function Address({
  url,
  className = "",
  label,
}: {
  url?: string;
  className?: string;
  label?: string;
}) {
  if (!url) return null;
  return (
    <p
      className={`deck-address ${className}`}
      style={
        className === "deck-demo-link"
          ? ({ "--address-fit": url.length } as CSSProperties)
          : undefined
      }
    >
      {label && `${label} `}
      <a href={url}>{url}</a>
    </p>
  );
}

function Opening({ facts, t }: SlideProps) {
  const { deck } = facts;
  return (
    <>
      <Slide title={t("deck.1.title")}>
        <div className="deck-split deck-opening">
          <div className="deck-copy">
            <p>{t("deck.1.a")}</p>
            {deck && <p>{t("deck.1.b").replace("{event}", deck.event)}</p>}
          </div>
          <Image
            className="deck-photo"
            src={deskPhoto}
            alt=""
            unoptimized
            preload
          />
        </div>
      </Slide>
      <Slide title={t("deck.2.title")}>
        <p>{t("deck.2.a")}</p>
        {deck && (
          <>
            <p>
              {t("deck.2.b")
                .replace(
                  "{openings}",
                  String(deck.dataset.openings_with_evacuees),
                )
                .replace(
                  "{gauge_warned_first}",
                  String(deck.dataset.gauge_warned_first),
                )}
            </p>
            <p className="deck-note">{t("deck.2.c")}</p>
          </>
        )}
      </Slide>
    </>
  );
}

function Product({ facts, t }: SlideProps) {
  const { desk, playbooks, actions } = facts;
  return (
    <>
      <Slide title={t("deck.3.title")}>
        <div className="deck-metrics">
          <Figure value={desk.districts} label={t("deck.3.districts")} />
          <Figure value={desk.orders} label={t("deck.3.orders")} />
          <Figure value={desk.asked} label={t("deck.3.asked")} />
          <Figure value={desk.held} label={t("deck.3.held")} />
        </div>
        <p>{t("deck.3.a")}</p>
        <p>{t("deck.3.b")}</p>
      </Slide>
      <Slide title={t("deck.4.title")}>
        <div className="deck-split">
          <div className="deck-copy">
            <p>{t("deck.4.a")}</p>
            <p>{t("deck.4.b")}</p>
            <p>{t("deck.4.c")}</p>
          </div>
          {playbooks && (
            <div className="deck-metrics deck-metrics-side">
              <Figure value={playbooks.length} label={t("deck.4.playbooks")} />
            </div>
          )}
        </div>
      </Slide>
      <Slide title={t("deck.5.title")}>
        {actions && (
          <p>
            {t("deck.5.a")
              .replace("{n}", String(actions.length))
              .replace(
                "{actions}",
                actions.map((id) => t(`action.${id}`).toLowerCase()).join(", "),
              )}
          </p>
        )}
        <p>{t("deck.5.b")}</p>
        <p>{t("deck.5.c")}</p>
        <p>{t("deck.5.d")}</p>
      </Slide>
    </>
  );
}

function Replay({ facts, t }: SlideProps) {
  const {
    replay,
    sensitivity: { half, high },
  } = facts;
  const policies = [
    [replay.agent, t("deck.6.agent")],
    [replay.deliver_anyway, t("deck.6.deliver")],
    [replay.hold_all, t("deck.6.hold")],
  ] as const;
  return (
    <Slide title={t("deck.6.title")}>
      {policies.map(
        ([summary, label]) =>
          summary && (
            <div className="deck-policy" key={label}>
              <strong>{label}</strong>
              <Figure value={summary.failed} label={t("deck.6.failed")} />
              <Figure value={summary.left} label={t("deck.6.left")} />
            </div>
          ),
      )}
      <div className="deck-replay-notes">
        {half !== undefined && high !== undefined && (
          <p>
            {t("deck.6.sens")
              .replace("{half}", String(half))
              .replace("{high}", String(high))}
          </p>
        )}
        <p className="deck-note">{t("deck.6.note")}</p>
      </div>
    </Slide>
  );
}

function Closing({ facts, t }: SlideProps) {
  const { runs, deck, publicUrl, demoUrl, repository } = facts;
  const demoTry = demoUrl && new URL("/try", demoUrl).href;
  const publicTry = publicUrl && new URL("/try", publicUrl).href;
  return (
    <>
      <Slide title={t("deck.7.title")}>
        <div className="deck-split">
          <div className="deck-copy">
            <p>{t("deck.7.a")}</p>
            <p>{t("deck.7.b")}</p>
            <p>{t("deck.7.c")}</p>
          </div>
          {runs && (runs.runs != null || runs.cards != null) && (
            <div className="deck-metrics deck-metrics-side">
              <Figure value={runs.runs} label={t("deck.7.runs")} />
              <Figure value={runs.cards} label={t("deck.7.cards")} />
            </div>
          )}
        </div>
      </Slide>
      <Slide title={t("deck.8.title")}>
        <p>{t("deck.8.a")}</p>
        <p>{t("deck.8.b")}</p>
        <Address url={deck?.dataset.url} />
      </Slide>
      <Slide title={t("deck.9.title")}>
        <div className="deck-split deck-phone">
          <div className="deck-copy">
            {(publicTry || demoTry) && (
              <p>{t(publicTry ? "deck.9.a" : "deck.9.offline")}</p>
            )}
            <div className="deck-links">
              <Address url={publicTry ?? demoTry} className="deck-demo-link" />
              {publicTry && (
                <Address
                  url={demoTry}
                  className="deck-after-session"
                  label={t("deck.9.after")}
                />
              )}
              <Address url={repository} className="deck-repository" />
            </div>
          </div>
          {publicTry && <DeckQr />}
        </div>
      </Slide>
      <Slide title={t("deck.10.title")}>
        <p className="deck-farewell">{t("deck.10.a")}</p>
        <p className="deck-farewell">{t("deck.10.b")}</p>
      </Slide>
    </>
  );
}

export function DeckSlides(props: SlideProps) {
  return (
    <>
      <Opening {...props} />
      <Product {...props} />
      <Replay {...props} />
      <Closing {...props} />
    </>
  );
}
