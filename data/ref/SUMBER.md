# Sumber data rujukan (bukan kod produk)

- `poskod-malaysia.json`: set data awam poskod Malaysia (github.com/AsyrafHussin/malaysia-postcodes, `all.json`, dimuat 5 Nov 2026):
  16 negeri, 444 bandar, 2,933 poskod. Bentuk: `state[] -> city[] -> postcode[]`. Dipakai untuk pesanan sintetik (poskod sebenar).
- `stesen-jps-datagovmy-2024-02.json`: dump `https://api.data.gov.my/flood-warning/` (1,276 stesen). Bacaannya BASI (kemas kini terakhir
  23 Feb 2024), jadi dipakai HANYA untuk metadata: nama stesen, daerah, negeri, lembangan, koordinat, paras ambang. Jangan pakai
  `water_level_current` darinya.
- `negeri-jps.txt`: kod negeri untuk laman JPS `publicinfobanjir.water.gov.my/aras-air/data-paras-air/aras-air-data/?state=<KOD>&district=ALL&station=ALL&lang=en`
  (jadual HTML hidup; 5 Nov 2026 Sabah dan Sarawak tiada jadual, TETAPI 17 Nov 2026 kesemua 15 kod ada baris stesen: SAB 5, SRK 108).
- Snapshot setiap jam (`bin/snapshot.sh`, cron `REDAH-SNAPSHOT`): `data/snapshot/<tarikh>/<jam>/` (gz). Ringkasan: `bin/ringkas.py` ->
  `state/ringkasan.md` + `state/peristiwa.json`.
- `penduduk-daerah-dosm-2026.json`: penduduk ikut daerah (ribu), DOSM `storage.dosm.gov.my/population/population_district.parquet`,
  tarikh 2026-01-01, sex=both age=overall ethnicity=overall (166 daerah, jumlah 34,389.6 ribu; dimuat 17 Nov 2026). Pemberat pesanan
  sintetik (PRD §5). Nama daerah DOSM ≠ registry JPS (cth "Larut Dan Matang") — padan melalui `padanan-daerah.json` dahulu, kemudian nama dinormalkan.
- `padanan-daerah.json` (18 Nov 2026, data sahaja): nama daerah DOSM/JKM → registry JPS. Diukur: tanpa jadual, 58/166 nama DOSM tidak
  padan walaupun dinormalkan (LMS = "Larut Dan Matang" + "Selama", "Ulu Langat", "Timur Laut", W.P.…); dengan jadual, semua daerah
  Semenanjung + W.P. padan kecuali Machang (tiada stesen). 46 baki = Sabah/Sarawak tanpa stesen dalam registry 2024.
  25 Nov 2026: `registry_state` + "Penang"/"Pulau Pinang", dan `met_to_registry` (nama kawasan amaran MetMalaysia → registry). Diukur atas
  158 teks amaran ribut petir/hujan yang dirakam 5–24 Nov: tanpa jadual, "Penang" (49 teks), "Larut Matang" (37), "Selama" (34),
  "Timor Laut" (9), "Barat Daya" (9), "Pulau Tioman" (8, → Rompin) tidak padan; dengan jadual hanya "Machang" (18, tiada stesen) tinggal.
- `peta-semenanjung.json` (24 Nov 2026, data sahaja): garis pantai Semenanjung + Pulau Pinang, Langkawi, Tioman, Pulau Ketam (155 titik
  `[lon, lat]`, 3 perpuluhan) dari Natural Earth 1:50m Admin 0 Countries v5.1.2 — DOMAIN AWAM
  (`raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson`). Untuk peta daerah `/ops`
  (PRD §10, `DESIGN.md`); penanda daerah = sentroid stesen registry.
- `pickup-points.json` (24 Nov 2026, data sahaja, SINTETIK): satu titik ambil rekaan setiap daerah tetingkap rakaman + daerah buletin
  (21 daerah, nama ejaan registry). Bukan perniagaan sebenar; disalin T0 ke `config/pickup-points.json` (PRD §13).
