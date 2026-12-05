"use client";

import { Mic, PhoneOff } from "lucide-react";
import { useEffect, useState } from "react";
import config from "@/config/call.json";
import samples from "@/data/fixtures/voice/expected.json";
import { Button } from "../ui/button";
import { TalkButton } from "./talk-button";

interface Props {
  t: (key: string) => string;
  preview: boolean;
  agent: string;
  heard: string;
  mic: boolean;
  finished: boolean;
  startTalk: () => void;
  stopTalk: () => void;
  playSample: (name: string) => Promise<void> | undefined;
  end: () => void;
}

function Timer({ preview }: { preview: boolean }) {
  const [seconds, setSeconds] = useState(preview ? 12 : 0);
  useEffect(() => {
    if (preview) return;
    const start = performance.now();
    const timer = setInterval(
      () => setSeconds(Math.floor((performance.now() - start) / 1000)),
      250,
    );
    return () => clearInterval(timer);
  }, [preview]);
  return (
    <time className="call-timer">
      {String(Math.floor(seconds / 60)).padStart(2, "0")}:
      {String(seconds % 60).padStart(2, "0")}
    </time>
  );
}

function Samples({ t, play }: { t: Props["t"]; play: (name: string) => void }) {
  return (
    <ul className="call-samples" aria-label={t("selection")}>
      {Object.entries(samples).map(([name, { transcript }]) => (
        <li key={name}>
          <Button
            variant="outline"
            data-sample={name}
            onClick={() => play(name)}
          >
            “{transcript.split(/\s+/).slice(0, 3).join(" ")}…”
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function LiveCall({
  t,
  preview,
  agent,
  heard,
  mic,
  finished,
  startTalk,
  stopTalk,
  playSample,
  end,
}: Props) {
  const [showSamples, setShowSamples] = useState(false);
  const [sampling, setSampling] = useState(false);
  const disabled = sampling || finished || !agent;

  async function play(name: string) {
    if (sampling) return;
    setSampling(true);
    setShowSamples(false);
    try {
      await playSample(name);
    } finally {
      setSampling(false);
    }
  }

  return (
    <div className="call-live">
      <Timer preview={preview} />
      <dl className="call-captions" aria-live="polite">
        <div>
          <dt>{t("agent")}</dt>
          <dd data-agent-caption>{agent}</dd>
        </div>
        <div>
          <dt>{t("heard")}</dt>
          <dd>{heard}</dd>
        </div>
      </dl>
      {config.turn === "push_to_talk" && (
        <TalkButton
          disabled={disabled}
          labels={{ hold: t("hold"), tap: t("tap"), send: t("send") }}
          start={startTalk}
          stop={stopTalk}
        />
      )}
      {!mic && <p role="status">{t("mic_unavailable")}</p>}
      <div className="call-controls">
        <Button variant="outline" onClick={end}>
          <PhoneOff />
          {t("end")}
        </Button>
        <Button
          variant="outline"
          disabled={disabled}
          aria-expanded={showSamples}
          onClick={() => setShowSamples(!showSamples)}
        >
          <Mic />
          {t("sample")}
        </Button>
      </div>
      {showSamples && <Samples t={t} play={(name) => void play(name)} />}
    </div>
  );
}
