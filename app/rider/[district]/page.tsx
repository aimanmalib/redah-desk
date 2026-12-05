import { connection } from "next/server";
import { Suspense } from "react";
import { openDb } from "../../../src/db";
import { deskLocale } from "../../../src/desk/request";
import { mode } from "../../../src/lib/clock";
import { riderRun } from "../../../src/rider/run";
import { RiderLoading } from "../loading";
import { RunView } from "./run-view";
import "../rider.css";

type Props = {
  params: Promise<{ district: string }>;
  searchParams: Promise<{ order?: string | string[] }>;
};

async function DistrictRun({ params, searchParams }: Props) {
  await connection();
  const [{ district: segment }, { order }] = await Promise.all([
    params,
    searchParams,
  ]);
  const followed = typeof order === "string" ? order : undefined;

  const run = readRun(segment, followed);
  if (run) {
    return (
      <RunView
        key={JSON.stringify([run.district, followed])}
        run={run}
        mode={mode()}
      />
    );
  }
  const { t } = await deskLocale();
  return (
    <main className="rider-shell" role="alert">
      {t("state.error")}
    </main>
  );
}

function readRun(segment: string, followed: string | undefined) {
  try {
    const district = decodeURIComponent(segment);
    const db = openDb();
    try {
      return riderRun(db, district, followed);
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<RiderLoading />}>
      <DistrictRun {...props} />
    </Suspense>
  );
}
