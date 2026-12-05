import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { openDb } from "../../src/db";
import { deskLocale } from "../../src/desk/request";
import { riderDistricts } from "../../src/rider/run";
import { RiderLoading } from "./loading";
import "./rider.css";

function readDistricts() {
  try {
    const db = openDb();
    try {
      return riderDistricts(db);
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

async function DistrictList({ searchParams }: Props) {
  await connection();
  const [{ t }, { embed }] = await Promise.all([deskLocale(), searchParams]);
  const districts = readDistricts();
  if (!districts) {
    return (
      <main className="rider-shell" role="alert">
        {t("state.error")}
      </main>
    );
  }
  return (
    <main className="rider-shell">
      <div className="rider-heading">
        <h1>{t("rider.title")}</h1>
      </div>
      {districts.length ? (
        <ul className="rider-districts">
          {districts.map((district) => (
            <li key={district}>
              <Link
                href={`/rider/${encodeURIComponent(district)}${embed === "1" ? "?embed=1" : ""}`}
              >
                {district}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>{t("rider.districts.empty")}</p>
      )}
    </main>
  );
}

type Props = { searchParams: Promise<{ embed?: string | string[] }> };

export default function Page(props: Props) {
  return (
    <Suspense fallback={<RiderLoading />}>
      <DistrictList {...props} />
    </Suspense>
  );
}
