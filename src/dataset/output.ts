import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
  writeSync,
} from "node:fs";
import { join } from "node:path";
import config from "../../config/dataset.json";
import { type Analysis, analyze } from "./analysis";
import { renderCard } from "./card";
import { emptyDistrict, levels, WARNING } from "./readers";
import type { Snapshot } from "./snapshot";
import { formatMinute } from "./time";

type Field = string | number;

function csvRow(fields: Field[]) {
  return (
    fields
      .map((field) => `"${String(field).replaceAll('"', '""')}"`)
      .join(",") + "\r\n"
  );
}

function writeCsv(path: string, header: string[], rows: Iterable<Field[]>) {
  const file = openSync(path, "w");
  try {
    writeSync(file, csvRow(header));
    let batch = "";
    for (const row of rows) {
      batch += csvRow(row);
      if (batch.length >= 64 * 1024) {
        writeSync(file, batch);
        batch = "";
      }
    }
    if (batch) writeSync(file, batch);
  } finally {
    closeSync(file);
  }
}

function* districtRows(snapshot: Snapshot, analysis: Analysis) {
  for (const { time, gauges, centres } of snapshot.readings) {
    for (const gauge of gauges.rows) {
      const centre = centres?.get(gauge.key);
      yield districtRow(
        time,
        gauge.state,
        gauge,
        centres !== undefined,
        centre?.flood ? centre : undefined,
      );
    }
    for (const centre of centres?.values() ?? []) {
      if (!analysis.gauges.has(centre.key)) {
        yield districtRow(
          time,
          centre.stateCode,
          emptyDistrict(centre.name),
          true,
          centre.flood ? centre : undefined,
        );
      }
    }
  }
}

function districtRow(
  time: number,
  state: string,
  gauge: ReturnType<typeof emptyDistrict>,
  hasJkm: boolean,
  centre?: { centres: number; evacuees: number },
) {
  return [
    formatMinute(time),
    state,
    gauge.name,
    gauge.stations,
    gauge.counted,
    levels[gauge.level],
    gauge.watch,
    gauge.warning,
    gauge.danger,
    Number(hasJkm),
    centre?.centres ?? 0,
    centre?.evacuees ?? 0,
  ];
}

function openingCounts(openings: Analysis["openings"]) {
  const withEvacuees = openings.rows.filter((row) => row.peak > 0);
  const warning = withEvacuees.filter(
    (row) => (row.windows.get(72)?.level ?? 0) >= WARNING,
  );
  const below = withEvacuees.filter((row) => {
    const level = row.windows.get(72)?.level ?? 0;
    return level > 0 && level < WARNING;
  });
  const noReading = withEvacuees.filter((row) => !row.windows.get(72)?.level);
  const evacuees = (rows: typeof withEvacuees) =>
    rows.reduce((sum, row) => sum + row.peak, 0);
  return {
    sudah_dibuka: openings.alreadyOpen,
    pembukaan_semua: openings.rows.length,
    pembukaan: withEvacuees.length,
    daerah_pembukaan: new Set(withEvacuees.map((row) => row.centre.key)).size,
    p_warning: warning.length,
    p_bawah: below.length,
    p_tiada_tolok: noReading.length,
    p_warning_24j: withEvacuees.filter(
      (row) => (row.windows.get(24)?.level ?? 0) >= WARNING,
    ).length,
    m_warning: evacuees(warning),
    m_bawah: evacuees(below),
    m_tiada_tolok: evacuees(noReading),
    m_jumlah: evacuees(withEvacuees),
  };
}

function summary(snapshot: Snapshot, analysis: Analysis) {
  const { jps, jkm, openings, onsets, gauges } = analysis;
  const stamp = (row?: { time: number }) =>
    row ? formatMinute(row.time).replace("T", " ") : "";
  const totals = jps
    .map(({ gauges }) =>
      gauges.rows.reduce((sum, row) => sum + row.stations, 0),
    )
    .sort((a, b) => a - b);
  const mid = Math.floor(totals.length / 2);
  const median = totals.length
    ? (totals[mid] + totals[Math.floor((totals.length - 1) / 2)]) / 2
    : 0;
  const complete = onsets.filter((row) => row.complete);
  return {
    dari: stamp(jps[0]),
    hingga: stamp(jps.at(-1)),
    jkm_dari: stamp(jkm[0]),
    jkm_hingga: stamp(jkm.at(-1)),
    bacaan_jps: jps.length,
    bacaan_jkm: jkm.length,
    stesen_median: median,
    bacaan_stesen: totals.reduce((sum, count) => sum + count, 0),
    amaran_cuaca: snapshot.warnings.length,
    daerah: gauges.size,
    baris_daerah_jam:
      [...gauges.values()].reduce((sum, rows) => sum + rows.length, 0) +
      jkm.reduce(
        (sum, row) =>
          sum +
          [...(row.centres?.keys() ?? [])].filter((key) => !gauges.has(key))
            .length,
        0,
      ),
    ...openingCounts(openings),
    mula_tolok: onsets.length,
    mula_tolok_lengkap: complete.length,
    mula_tolok_diikuti: complete.filter((row) => row.followed).length,
  };
}

function writeOpenings(data: string, analysis: Analysis) {
  writeCsv(
    join(data, "episod.csv"),
    [
      "daerah",
      "negeri",
      "mula_dilihat_myt",
      "pusat",
      "mangsa_mula",
      "mangsa_puncak_72j",
      "stesen_tolok_daerah",
      ...config.windows_hours.flatMap((hours) => [
        `aras_tertinggi_${hours}j`,
        `jam_awal_warning_${hours}j`,
      ]),
      "aras_tertinggi_24j_selepas",
    ],
    analysis.openings.rows.map(({ centre, peak, stations, windows, after }) => [
      centre.name,
      centre.state,
      formatMinute(centre.time),
      centre.centres,
      centre.evacuees,
      peak,
      stations,
      ...[...windows.values()].flatMap(({ level, lead }) => [
        levels[level],
        lead,
      ]),
      levels[after],
    ]),
  );
}

function writeOnsets(data: string, analysis: Analysis) {
  writeCsv(
    join(data, "mula_tolok.csv"),
    [
      "daerah",
      "negeri",
      "mula_warning_myt",
      "aras",
      "pusat_banjir_dalam_72j",
      "jam_hingga_pusat",
      "tetingkap_72j_lengkap",
    ],
    analysis.onsets.map(({ gauge, followed, delay, complete }) => [
      gauge.name,
      gauge.state,
      formatMinute(gauge.time),
      levels[gauge.level],
      Number(followed),
      delay,
      Number(complete),
    ]),
  );
}

export function writeDataset(
  out: string,
  snapshot: Snapshot,
  templatePath: string,
) {
  const analysis = analyze(snapshot);
  const counts = summary(snapshot, analysis);
  const card = renderCard(
    readFileSync(templatePath, "utf8"),
    counts,
    config.code_url,
  );
  const data = join(out, "data");
  mkdirSync(data, { recursive: true });
  writeCsv(
    join(data, "daerah_jam.csv"),
    [
      "snapshot_myt",
      "negeri",
      "daerah",
      "stesen",
      "stesen_dikira",
      "aras_tolok",
      "bil_watch",
      "bil_warning",
      "bil_danger",
      "jkm_dibaca",
      "pusat_banjir_dibuka",
      "mangsa_banjir",
    ],
    districtRows(snapshot, analysis),
  );
  writeOpenings(data, analysis);
  writeOnsets(data, analysis);
  writeCsv(
    join(data, "amaran_cuaca.csv"),
    [
      "issued",
      "title_en",
      "title_bm",
      "valid_from",
      "valid_to",
      "heading_en",
      "text_en",
      "text_bm",
    ],
    snapshot.warnings,
  );
  writeFileSync(
    join(data, "ringkasan.json"),
    JSON.stringify(counts, null, 2) + "\n",
  );
  writeFileSync(join(out, "README.md"), card);
}
