import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  beatFromQuery,
  nextBeat,
  prevBeat,
  type DeskReport,
} from "../../src/stage/story";

export function useCanvasScale() {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    function fit() {
      setScale(Math.min(innerWidth / 1536, innerHeight / 864, 1));
    }
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return scale;
}

export function usePresentation(count: number, seconds: number) {
  const beat = beatFromQuery(useSearchParams().get("beat") ?? undefined, count);
  const [playing, setPlaying] = useState(false);
  const change = useCallback(
    (direction: "next" | "previous" | "reset") => {
      const url = new URL(window.location.href);
      const current = beatFromQuery(
        url.searchParams.get("beat") ?? undefined,
        count,
      );
      const target =
        direction === "next"
          ? nextBeat(current, count)
          : direction === "previous"
            ? prevBeat(current)
            : 1;
      if (direction === "reset" || target === count) setPlaying(false);
      if (target === current && url.searchParams.get("beat") === String(target))
        return;
      url.searchParams.set("beat", String(target));
      window.history.pushState(null, "", url);
    },
    [count],
  );

  function togglePlay() {
    if (beat === count) change("reset");
    setPlaying((active) => !active);
  }

  useEffect(() => {
    if (!playing || beat === count) return;
    const timer = window.setTimeout(() => change("next"), seconds * 1000);
    return () => window.clearTimeout(timer);
  }, [beat, playing, change, count, seconds]);

  return { beat, playing, change, togglePlay };
}

export function useStageKeys(
  change: ReturnType<typeof usePresentation>["change"],
  togglePlay: () => void,
) {
  function keydown(event: KeyboardEvent) {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.isComposing
    )
      return;
    const target = event.target as HTMLElement | null;
    if (
      target?.isContentEditable ||
      target?.closest?.("input, textarea, select, [role=textbox]")
    )
      return;
    switch (event.key) {
      case "ArrowRight":
      case "PageDown":
      case " ":
        event.preventDefault();
        change("next");
        break;
      case "ArrowLeft":
      case "PageUp":
        event.preventDefault();
        change("previous");
        break;
      case "p":
      case "P":
        event.preventDefault();
        if (!event.repeat) togglePlay();
    }
  }

  const handler = useRef<(event: KeyboardEvent) => void>(null);
  const dispatch = useCallback(
    (event: KeyboardEvent) => handler.current?.(event),
    [],
  );
  useEffect(() => {
    handler.current = keydown;
  });
  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    window.addEventListener("keydown", dispatch, options);

    function bind(event: Event) {
      const frame = event.target;
      if (frame instanceof HTMLIFrameElement && frame.closest(".stage-canvas"))
        frame.contentDocument?.addEventListener("keydown", dispatch, options);
    }

    document.addEventListener("load", bind, { ...options, capture: true });
    for (const frame of document.querySelectorAll<HTMLIFrameElement>(
      ".stage-canvas iframe",
    ))
      frame.contentDocument?.addEventListener("keydown", dispatch, options);
    return () => controller.abort();
  }, [dispatch]);
}

export function useDeskReport(initial: DeskReport) {
  const [report, setReport] = useState(initial);
  const desk = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (
        event.origin !== location.origin ||
        event.source !== desk.current?.contentWindow
      )
        return;
      const data = event.data;
      if (
        data?.type === "redah:desk" &&
        typeof data.at === "string" &&
        Number.isFinite(Date.parse(data.at)) &&
        Number.isSafeInteger(data.orders) &&
        data.orders >= 0 &&
        Number.isSafeInteger(data.districts) &&
        data.districts >= 0
      )
        setReport({
          at: data.at,
          orders: data.orders,
          districts: data.districts,
        });
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return { desk, report };
}
