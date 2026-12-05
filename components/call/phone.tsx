"use client";

import { PhoneCall, PhoneOff } from "lucide-react";
import Link from "next/link";
import { useRef, useSyncExternalStore } from "react";
import type { Locale } from "@/src/lib/i18n";
import { Button } from "../ui/button";
import { LiveCall } from "./live";
import { useCall } from "./use-call";

interface Props {
  orderId: string;
  locale: Locale;
  embed: boolean;
  available: boolean;
  words: Record<string, string>;
  previewCaption?: string;
  backLabel?: string;
}

function CallHeader({ orderId, locale, embed, words, previewCaption }: Props) {
  const other = locale === "ms" ? "en" : "ms";
  return (
    <header className="call-top">
      <h1>{words["call.title"].replace("{id}", orderId)}</h1>
      <Link
        href={`?lang=${other}${embed ? "&embed=1" : ""}${previewCaption ? "&preview=active" : ""}`}
        hrefLang={other}
        aria-label={words[`lang.${other}`]}
      >
        {words["call.switch"]}
      </Link>
    </header>
  );
}

function subscribeToHydration() {
  return () => undefined;
}

function Incoming({
  t,
  answer,
  decline,
}: {
  t: (key: string) => string;
  answer: () => void;
  decline: () => void;
}) {
  const ready = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  return (
    <div className="call-incoming">
      <Button size="lg" onClick={answer} disabled={!ready}>
        <PhoneCall />
        {t("answer")}
      </Button>
      <Button size="lg" variant="outline" onClick={decline} disabled={!ready}>
        <PhoneOff />
        {t("decline")}
      </Button>
    </div>
  );
}

export function CallPhone(props: Props) {
  const { orderId, locale, embed, available, words, previewCaption } = props;
  const t = (key: string) => words[`call.${key}`];
  const encoded = encodeURIComponent(orderId);
  const chat = `/chat/${encoded}?lang=${locale}${embed ? "&embed=1" : ""}`;
  const player = useRef<HTMLAudioElement>(null);
  const live = useCall(
    `/api/call/${encoded}`,
    locale,
    player,
    previewCaption
      ? { agent: previewCaption, heard: t("preview_heard") }
      : undefined,
  );
  const { screen, heard, decision } = live;
  const waiting =
    screen === "connecting" || (screen === "active" && !live.agent);
  const showResult =
    !available || ["unavailable", "ended", "declined"].includes(screen);

  return (
    <main className="call-phone" data-embed={embed} lang={locale}>
      <audio ref={player} autoPlay />
      <CallHeader {...props} />
      {available && screen === "incoming" && (
        <Incoming t={t} answer={live.answer} decline={live.decline} />
      )}
      {waiting && (
        <div className="call-state">
          <p role="status">{t("connecting")}</p>
          {live.slow && (
            <>
              <p role="status">{t("slow")}</p>
              <Button asChild variant="outline">
                <Link href={chat}>{t("chat_instead")}</Link>
              </Button>
            </>
          )}
        </div>
      )}
      {screen === "active" && (
        <LiveCall
          {...live}
          finished={!!decision}
          preview={!!previewCaption}
          t={t}
        />
      )}
      {showResult && (
        <div className="call-result" data-call-result aria-live="polite">
          {heard && <p>{t("result_heard").replace("{text}", heard)}</p>}
          <p>{decision || t(!available ? "none" : screen)}</p>
          <Button asChild variant="outline">
            <Link href={chat}>{t("chat")}</Link>
          </Button>
          {props.backLabel && (
            <Link href="/try" prefetch={false} className="underline">
              {props.backLabel}
            </Link>
          )}
        </div>
      )}
    </main>
  );
}
