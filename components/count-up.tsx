"use client";

import { useEffect, useRef, useState } from "react";

export function useCountUp(value: number) {
  const [display, setDisplay] = useState(value);
  const displayed = useRef(value);
  useEffect(() => {
    const previous = displayed.current;
    if (previous === value) return;
    let animation = 0;
    let start: number | undefined;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    function tick(time: number) {
      start ??= time;
      const progress = reduced ? 1 : Math.min((time - start) / 900, 1);
      displayed.current = Math.round(
        previous + (value - previous) * (1 - (1 - progress) ** 3),
      );
      setDisplay(displayed.current);
      if (progress < 1) animation = requestAnimationFrame(tick);
    }
    animation = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animation);
  }, [value]);
  return display;
}

export function CountUp({ value }: { value: number }) {
  return <span className="tabular-nums">{useCountUp(value)}</span>;
}
