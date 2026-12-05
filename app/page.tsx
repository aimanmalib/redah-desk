import { existsSync } from "node:fs";
import { join } from "node:path";
import { headers } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { Refresh } from "../components/desk/runtime";
import { registry } from "../src/compiler/files";
import { openDb } from "../src/db";
import { readDesk } from "../src/desk/live";
import { deskLocale } from "../src/desk/request";
import { CompileRoll, How, LandingFloor } from "./(landing)/details";
import { Hero, Intro } from "./(landing)/intro";
import { LandingLinks } from "./(landing)/links";
import { TodaySkeleton, TodayStrip } from "./(landing)/today";
import "./(landing)/landing.css";

async function Landing() {
  await connection();
  const [{ t }, request] = await Promise.all([deskLocale(), headers()]);
  const publicRequest = request.get("x-redah-public") === "1";
  const db = openDb();
  let snapshot: Awaited<ReturnType<typeof readDesk>>;
  try {
    snapshot = await readDesk(db);
  } finally {
    db.close();
  }
  const approver = snapshot.compile
    ? (registry(process.cwd()).find(
        ({ id }) => id === snapshot.compile?.run.playbook_id,
      )?.approved_by ?? null)
    : null;
  return (
    <main className="landing">
      <Refresh />
      <Hero text={t("landing.hero")} />
      <Intro
        t={t}
        replay={snapshot.replay}
        publicRequest={publicRequest}
        hasTunnel={existsSync(join(process.cwd(), ".data", "public-url.txt"))}
      />
      <Suspense fallback={<TodaySkeleton />}>
        <TodayStrip />
      </Suspense>
      <LandingFloor t={t} snapshot={snapshot} />
      <div className="landing-details">
        <How t={t} />
        <CompileRoll t={t} compile={snapshot.compile} approver={approver} />
      </div>
      <LandingLinks t={t} publicRequest={publicRequest} />
    </main>
  );
}

export default function Home() {
  return (
    <Suspense>
      <Landing />
    </Suspense>
  );
}
