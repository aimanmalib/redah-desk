"use client";

import { useRef, useState } from "react";
import { useLocale } from "../locale-provider";

export function VoiceBubble({
  orderId,
  messageId,
  transcript,
}: {
  orderId: string;
  messageId: string;
  transcript: string | null | undefined;
}) {
  const { t } = useLocale();
  const [duration, setDuration] = useState("");
  const findingEnd = useRef(false);
  const endpoint = `/api/chat/${encodeURIComponent(orderId)}/voice`;

  function readDuration(audio: HTMLAudioElement) {
    if (!Number.isFinite(audio.duration)) return;
    const total = Math.round(audio.duration);
    setDuration(
      `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`,
    );
    if (findingEnd.current) {
      findingEnd.current = false;
      audio.currentTime = 0;
    }
  }

  return (
    <div style={{ width: 256, maxWidth: "100%", overflowWrap: "anywhere" }}>
      <audio
        aria-label={t("voice.play")}
        style={{ display: "block", width: "100%", maxWidth: "100%" }}
        controls
        preload="metadata"
        src={`${endpoint}?message=${encodeURIComponent(messageId)}`}
        onLoadedMetadata={({ currentTarget }) => {
          if (currentTarget.duration === Infinity) {
            findingEnd.current = true;
            currentTarget.currentTime = Number.MAX_SAFE_INTEGER;
          }
          readDuration(currentTarget);
        }}
        onDurationChange={({ currentTarget }) => readDuration(currentTarget)}
      />
      {duration && (
        <p className="font-mono text-xs" aria-label={t("voice.length")}>
          {duration}
        </p>
      )}
      <p>
        {transcript
          ? t("voice.heard").replace("{transcript}", () => transcript)
          : t("voice.unavailable")}
      </p>
    </div>
  );
}
