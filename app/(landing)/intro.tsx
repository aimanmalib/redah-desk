import Link from "next/link";
import { CountUp } from "../../components/count-up";
import { Tape, type TapePart } from "../../components/floor/tape";
import { Button } from "../../components/ui/button";
import { mode } from "../../src/lib/clock";
import type { Translate } from "../../src/desk/format";
import type { ReplaySummary } from "../../src/lib/types";
import { landingProof } from "../../src/landing/proof";
import { TryQr } from "./qr";

const tags = /<b>(.*?)<\/b>/g;

export function Hero({ text }: { text: string }) {
  const lines = text
    .split("\n")
    .map((line): TapePart[] =>
      line
        .split(tags)
        .map((text, index) => ({ text, stress: index % 2 === 1 })),
    );
  const length = Math.max(
    ...lines.map((line) =>
      line.reduce(
        (sum, part) => sum + ("text" in part ? part.text.length : 0),
        0,
      ),
    ),
  );
  return (
    <div
      className="landing-hero"
      style={{ "--landing-line": length } as React.CSSProperties}
    >
      {lines.map((parts, index) => (
        <Tape key={index} size="hero" parts={parts} />
      ))}
    </div>
  );
}

export function Intro({
  t,
  replay,
  publicRequest,
  hasTunnel,
}: {
  t: Translate;
  replay: ReplaySummary[];
  publicRequest: boolean;
  hasTunnel: boolean;
}) {
  return (
    <div className="landing-intro">
      <div className="landing-description">
        <p className="landing-sub">{t("landing.sub")}</p>
        <p className="landing-mode">{t(`landing.mode.${mode()}`)}</p>
        {(!publicRequest || hasTunnel) && (
          <div className="landing-actions">
            {!publicRequest && (
              <>
                <Button asChild>
                  <Link href="/stage">{t("landing.stage")}</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/ops">{t("landing.desk")}</Link>
                </Button>
              </>
            )}
            {hasTunnel && (
              <Button asChild variant="outline" className="landing-try-button">
                <Link href="/try">{t("landing.try_button")}</Link>
              </Button>
            )}
          </div>
        )}
      </div>
      {hasTunnel && <TryQr caption={t("landing.try")} />}
      <Proof t={t} replay={replay} />
    </div>
  );
}

function Proof({ replay, t }: { replay: ReplaySummary[]; t: Translate }) {
  const { avoided, avoidedLabel, empty, resolved } = landingProof(replay, t);
  return (
    <div className="landing-proof">
      <dl className="landing-stats">
        <div>
          <dt>{avoidedLabel ?? t("landing.stat.avoided_empty")}</dt>
          <dd className={avoided === null ? "landing-empty" : undefined}>
            {avoided === null ? empty : <CountUp value={avoided} />}
          </dd>
        </div>
        <div>
          <dt>{t("landing.stat.resolved")}</dt>
          <dd className={resolved === null ? "landing-empty" : undefined}>
            {resolved === null ? (
              empty
            ) : (
              <>
                <CountUp value={resolved} />%
              </>
            )}
          </dd>
        </div>
      </dl>
      <p>{t("landing.sim")}</p>
    </div>
  );
}
