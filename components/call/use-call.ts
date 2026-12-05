"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { RealtimeCall } from "@/src/call/realtime";

type Screen =
  "incoming" | "connecting" | "active" | "unavailable" | "ended" | "declined";

export function useCall(
  endpoint: string,
  lang: string,
  player: RefObject<HTMLAudioElement | null>,
  preview?: { agent: string; heard: string },
) {
  const [screen, setScreen] = useState<Screen>(preview ? "active" : "incoming");
  const [agent, setAgent] = useState(preview?.agent ?? "");
  const [heard, setHeard] = useState(preview?.heard ?? "");
  const [decision, setDecision] = useState("");
  const [mic, setMic] = useState(true);
  const [slow, setSlow] = useState(false);
  const call = useRef<RealtimeCall | null>(null);
  useEffect(() => () => call.current?.end(false, false), []);

  function answer() {
    if (!player.current || call.current) return;
    setScreen("connecting");
    try {
      call.current = new RealtimeCall(endpoint, `?lang=${lang}`, {
        connected: () => setScreen("active"),
        slow: setSlow,
        caption: (side, text) => (side === "agent" ? setAgent : setHeard)(text),
        decision: setDecision,
        micUnavailable: () => setMic(false),
        ended: (unavailable) =>
          setScreen(unavailable ? "unavailable" : "ended"),
      });
      void call.current.start(player.current);
    } catch {
      setScreen("unavailable");
    }
  }

  function end() {
    if (call.current) call.current.end(false);
    else setScreen("ended");
  }

  return {
    agent,
    heard,
    decision,
    mic,
    slow,
    screen,
    answer,
    end,
    startTalk: () => void call.current?.press(),
    stopTalk: () => void call.current?.release(),
    playSample: (name: string) => call.current?.sample(name),
    decline: () => setScreen("declined"),
  };
}
