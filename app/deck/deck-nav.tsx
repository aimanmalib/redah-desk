"use client";

import { useEffect, useState } from "react";

function keyDirection(event: KeyboardEvent) {
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.isComposing
  )
    return 0;
  const target = event.target as HTMLElement | null;
  if (
    target?.isContentEditable ||
    target?.closest?.("input, textarea, select, [role=textbox]")
  )
    return 0;
  switch (event.key) {
    case "ArrowRight":
    case "PageDown":
    case " ":
      return 1;
    case "ArrowLeft":
    case "PageUp":
      return -1;
    default:
      return 0;
  }
}

export function DeckNav({
  initial,
  count,
}: {
  initial: number;
  count: number;
}) {
  const [current, setCurrent] = useState(initial);
  useEffect(() => {
    const slides = Array.from(document.querySelectorAll(".deck-slide"));
    let active = initial;

    function goTo(index: number) {
      active = index;
      slides[index - 1]?.scrollIntoView({ behavior: "instant" });
      setCurrent(index);
    }

    function onScroll() {
      const midpoint = window.innerHeight / 2;
      const index = slides.findIndex((slide) => {
        const { top, bottom } = slide.getBoundingClientRect();
        return top <= midpoint && bottom > midpoint;
      });
      if (index !== -1) {
        active = index + 1;
        setCurrent(active);
      }
    }

    function onKey(event: KeyboardEvent) {
      const direction = keyDirection(event);
      if (!direction) return;
      event.preventDefault();
      const next = Math.min(count, Math.max(1, active + direction));
      if (next !== active) goTo(next);
    }

    goTo(initial);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
    };
  }, [initial, count]);

  return (
    <p className="deck-counter">
      {current} / {count}
    </p>
  );
}
