"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pause, Play } from "lucide-react";
import config from "../../config/desk.json";
import { Button } from "../ui/button";

export type HourChip = {
  href: string;
  time: string;
  count: number;
  current: boolean;
};

export function Hours({
  chips,
  title,
  play,
  pause,
}: {
  chips: HourChip[];
  title: string;
  play: string;
  pause: string;
}) {
  const [playing, setPlaying] = useState(false);
  const router = useRouter();
  useEffect(() => {
    if (!playing) return;
    const index = chips.findIndex((chip) => chip.current);
    const next = chips[(index + 1) % chips.length];
    if (!next) return;
    const timer = window.setTimeout(
      () => router.replace(next.href, { scroll: false }),
      config.play_step_seconds * 1000,
    );
    return () => clearTimeout(timer);
  }, [chips, playing, router]);
  if (!chips.length) return null;
  return (
    <nav aria-label={title} className="desk-hours">
      <span>{title}</span>
      <div>
        {chips.map((chip) => (
          <Link
            key={chip.href}
            href={chip.href}
            scroll={false}
            aria-current={chip.current ? "true" : undefined}
          >
            <span>{chip.time}</span> <b>{chip.count}</b>
          </Link>
        ))}
      </div>
      <Button
        size="icon"
        variant="outline"
        type="button"
        aria-label={playing ? pause : play}
        onClick={() => setPlaying(!playing)}
      >
        {playing ? <Pause /> : <Play />}
      </Button>
    </nav>
  );
}
