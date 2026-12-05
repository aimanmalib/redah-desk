import { connection } from "next/server";
import { Suspense } from "react";
import settings from "../../config/stage.json";
import clock from "../../config/clock.json";
import { DeskLoading } from "../../components/desk/shared";
import { openDb } from "../../src/db";
import { deskReport } from "../../src/desk/board";
import { deskHeadline } from "../../src/desk/view";
import { mode, now } from "../../src/lib/clock";
import {
  beatFromQuery,
  loadBeats,
  riderAvailable,
} from "../../src/stage/beats";
import { Stage } from "./stage";
import "./stage.css";

type Props = {
  searchParams: Promise<{ beat?: string | string[] }>;
};

async function StageContent({ searchParams }: Props) {
  await connection();
  const story = loadBeats(settings);
  const { beat } = await searchParams;
  const index = beatFromQuery(
    Array.isArray(beat) ? beat[0] : beat,
    story.beats.length,
  );
  const path = new URL(story.beats[index - 1].ops, "http://stage.local");
  const desk = path.pathname === "/ops";
  const hour = desk ? path.searchParams.get("at") : null;
  const db = openDb();
  try {
    const headline = await deskHeadline(db, hour ?? undefined);
    return (
      <Stage
        story={story}
        riderAvailable={riderAvailable()}
        initialReport={deskReport(headline, now().toISOString())}
        mode={mode()}
        demoNow={clock.demo_now}
        offlineModel={process.env.REDAH_FAKE_MODEL === "1"}
      />
    );
  } finally {
    db.close();
  }
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DeskLoading />}>
      <StageContent {...props} />
    </Suspense>
  );
}
