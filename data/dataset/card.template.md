---
license: other
license_name: mixed-official-sources
license_link: https://huggingface.co/datasets/sasateguh/flood-signals-my#rights
language:
  - en
  - ms
pretty_name: "flood-signals-my: hourly official flood signals in Malaysia, by district"
tags:
  - flood
  - disaster
  - early-warning
  - hydrology
  - time-series
  - malaysia
size_categories:
  - 10K<n<100K
configs:
  - config_name: district_hours
    data_files: data/daerah_jam.csv
    default: true
  - config_name: openings
    data_files: data/episod.csv
  - config_name: gauge_onsets
    data_files: data/mula_tolok.csv
  - config_name: weather_warnings
    data_files: data/amaran_cuaca.csv
---

# flood-signals-my

One month of official flood signals in Malaysia, recorded every hour and reduced to one row per district and hour: the highest
level any river gauge in the district reported, and how many flood relief centres were open there. It was recorded to answer
one question: **when people are moved to a flood relief centre, had a river gauge in their district warned first?**

Recorded from {{dari}} to {{hingga}} (Malaysia time): {{bacaan_jps}} hourly readings of the public water-level pages of the
Department of Irrigation and Drainage (JPS) for all 15 state codes, about {{stesen_median}} stations in each reading
({{bacaan_stesen}} station rows in all); {{bacaan_jkm}} readings of the Social Welfare Department's (JKM) relief-centre page,
from {{jkm_dari}} to {{jkm_hingga}}; and {{amaran_cuaca}} distinct entries of MetMalaysia's warning list (marine warnings and
"No Advisory" entries included).

## What it shows

In the relief-centre readings, a district that had no flood relief centre for at least 24 hours opened one {{pembukaan}}
times with evacuees ({{pembukaan_semua}} times counting openings that stayed at zero evacuees), in {{daerah_pembukaan}}
different districts.

| At the hour the centres were first listed | Openings | Evacuees at their peak in the next 72 hours |
|---|---|---|
| A gauge in the district had reached warning or danger in the 72 hours before | {{p_warning}} | {{m_warning}} |
| Gauges in the district had stayed below warning | {{p_bawah}} | {{m_bawah}} |
| The district has no gauge with a usable reading in the public table | {{p_tiada_tolok}} | {{m_tiada_tolok}} |
| All openings with evacuees | {{pembukaan}} | {{m_jumlah}} |

The other direction: in the same period a district's gauges newly reached warning or danger {{mula_tolok}} times (after 24
hours with no reading at warning or danger, and at least 18 recorded hours in them). For {{mula_tolok_lengkap}} of those the
following 72 hours were recorded, and a flood relief centre was open in that district within those 72 hours in
{{mula_tolok_diikuti}}.

The two signals measure different things: a gauge measures a river at one point, and the relief-centre list records where
people were moved. These are counts over a few weeks of one monsoon, at district level. They are not a judgement of any
agency's system: flash floods, drainage floods and districts without a station are outside what a river gauge can report.

## Files

| Config | File | Rows | One row is |
|---|---|---|---|
| `district_hours` | `data/daerah_jam.csv` | {{baris_daerah_jam}} | one district at one hourly reading |
| `openings` | `data/episod.csv` | {{pembukaan_semua}} | one new opening of flood relief centres in a district |
| `gauge_onsets` | `data/mula_tolok.csv` | {{mula_tolok}} | one time a district's gauges newly reached warning or danger |
| `weather_warnings` | `data/amaran_cuaca.csv` | {{amaran_cuaca}} | one entry of MetMalaysia's warning list |

`data/ringkasan.json` holds the counts above as the export script computed them. Field names are Malay.

`district_hours`: `snapshot_myt` (the hour of the reading, Malaysia time), `negeri` (JPS state code), `daerah` (district as
JPS names it), `stesen` (stations listed for the district), `stesen_dikira` (stations whose reading counted at that hour),
`aras_tolok` (highest level among those: `normal`, `watch`, `warning`, `danger`, or `tiada` when no station had a usable
reading; `watch` is at or above the JPS alert threshold), `bil_watch`, `bil_warning`, `bil_danger` (stations at each level),
`jkm_dibaca` (1 when the JKM page was read at that hour), `pusat_banjir_dibuka` (flood relief centres open in the district)
and `mangsa_banjir` (evacuees in them).

`openings`: `daerah`, `negeri`, `mula_dilihat_myt` (the first reading that lists the district), `pusat`, `mangsa_mula`,
`mangsa_puncak_72j` (most evacuees in the next 72 hours), `stesen_tolok_daerah` (0 = no gauge in the public table), and for the
24 and 72 hours before: `aras_tertinggi_24j`, `aras_tertinggi_72j` (highest gauge level) and `jam_awal_warning_24j`,
`jam_awal_warning_72j` (hours between the first reading at warning or danger and the opening); `aras_tertinggi_24j_selepas`
(highest level in the 24 hours after).

`gauge_onsets`: `daerah`, `negeri`, `mula_warning_myt`, `aras`, `pusat_banjir_dalam_72j` (1 when a flood relief centre was
open in the district within 72 hours), `jam_hingga_pusat`, `tetingkap_72j_lengkap` (0 when fewer than 72 hours were recorded
after the onset).

`weather_warnings`: `issued`, `title_en`, `title_bm`, `valid_from`, `valid_to`, `heading_en`, `text_en`, `text_bm`, as the
open data service returns them.

## Method

- A cron job on one server fetched each source once an hour and stored the page as it came. Nothing was edited.
- The tables were built by the export script of the Redah repository ({{code_url}}). A level is the page's own reading
  compared with the page's own thresholds for that station (`watch` at or above alert, then `warning`, then `danger`). A
  reading of -9999, or a station without a warning and a danger threshold, has no level, and a reading counts for six hours
  after the page's "last updated" time. Every station row counts, with or without a station id.
- An opening is counted when a district appears in the relief-centre table under the disaster type `Banjir` after at least 24
  hours in which it was absent and the page was read at least 18 times. {{sudah_dibuka}} districts already had centres open
  when the recording of that page began or before enough readings existed; they are not counted.
- JKM district names are matched to JPS district names by name, without regard to case or commas, with one entry written
  by hand: "Shah Alam", which JPS lists under the district Petaling. A JKM district that no JPS page names is kept, as a
  district with no gauge.

## Limits

- A few weeks of relief-centre data and one monsoon period: small numbers, given as counts and never as rates.
- District level only. A gauge at danger does not mean every street in the district is flooded, and a relief centre does not
  say which river, if any, caused the flood.
- The relief-centre page lists a district only while a centre is open, and a centre can stay open after the water has fallen.
- Sensor errors are in the data as the pages showed them, with no filter. Two stations with implausible readings were found
  by hand on 10 and 13 November (Sungai Cherul at Jambatan Ban Ho, Sungai Besut at Kg. La). A false high reading can count as
  a gauge warning that no relief centre follows.
- Hours are missing where the recording failed, and Sabah has few stations in the public table, so most of its districts
  count as having no gauge.

## Rights

The tables in this repository are a compilation of facts: levels derived from readings, counts by district, and the
comparison between them. The compilation and this text are offered under CC BY 4.0.

The readings behind them belong to their sources. MetMalaysia's warnings come from the Malaysian government's open data service
(`api.data.gov.my`), which is licensed CC BY 4.0. The JPS water-level pages (`publicinfobanjir.water.gov.my`) and the JKM
relief-centre page (`infobencanajkmv2.jkm.gov.my`) state copyright and give no reuse licence, so this repository does not
redistribute those pages or a station-level table: it publishes district-level levels and counts derived from them, with the
source named. If you represent one of the agencies and want something changed or removed, open a discussion on this repository.

This dataset is not affiliated with or endorsed by JPS, JKM, MetMalaysia or NADMA.

## Credits

Recorded by Team Redah for Redah, a disruption desk for parcel delivery. The export script was written by Codex on 5 December
2026 at the Sea x OpenAI Regional Codex Hackathon Malaysia, and the tables were built with it the same day. Made by [Aiman
Malib](https://aimanmalib.com) at [Sasa Teguh](https://sasateguh.com), Malaysia. The readings are the agencies' own.
