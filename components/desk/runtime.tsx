"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import config from "../../config/desk.json";
import type { deskReport } from "../../src/desk/board";

export function Refresh() {
  const router = useRouter();
  useEffect(() => {
    let timer: number | undefined;
    function update() {
      window.clearInterval(timer);
      if (!document.hidden)
        timer = window.setInterval(
          () => router.refresh(),
          config.refresh_seconds * 1000,
        );
    }
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [router]);
  return null;
}

export function DeskFrameReport({
  report,
}: {
  report: ReturnType<typeof deskReport>;
}) {
  useEffect(() => {
    if (window.parent !== window)
      window.parent.postMessage(report, window.location.origin);
  });
  return null;
}

export function ScrollToPanel({ id }: { id?: string }) {
  useEffect(() => {
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [id]);
  return null;
}
