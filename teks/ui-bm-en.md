# Teks skrin BM dan EN (dokumen; pada hari H Codex menyalinnya ke `locales/ms/<modul>.json` dan `locales/en/<modul>.json`; bahagian Umum ke `common.json`)

Peraturan: setiap kunci ada dua bahasa; BM dahulu. Tiada teks dalam kod. Nada: tenang, pendek, tiada seruan, tiada emoji.

## Umum
| Kunci | BM | EN |
|---|---|---|
| app.name | Redah | Redah |
| app.tagline | Meja gangguan penghantaran | Delivery disruption desk |
| nav.ops | Meja ops | Ops desk |
| nav.seller | Penjual | Seller |
| nav.chat | Sembang pembeli | Buyer chat |
| nav.ops.short | Ops | Ops |
| nav.seller.short | Penjual | Seller |
| nav.chat.short | Sembang | Chat |
| locale.toggle | EN | BM |
| header.data_live | Langsung · isyarat rasmi | Live · official signals |
| header.data_recorded | Main semula · isyarat rasmi {time} | Replay · official signals of {time} |
| header.orders_synthetic | Pesanan sintetik | Synthetic orders |
| header.mode_short | Main semula {date}, {time} · pesanan sintetik | Replay of {date}, {time} · synthetic orders |
| header.data_recorded.title | Bacaan rasmi JPS, JKM dan MetMalaysia yang dirakam pada hari itu, dimainkan semula di sini. | Official JPS, JKM and MetMalaysia readings recorded on that day, replayed here. |
| header.orders_synthetic.title | Pesanan dijana untuk demo; tiada data pelanggan sebenar. | Generated orders for the demo; no real customer data. |
| header.model_offline | Model luar talian (peraturan sahaja) | Model offline (rules only) |
| state.loading | Memuatkan | Loading |
| state.empty | Tiada data untuk ditunjukkan | Nothing to show yet |
| state.error | Tidak dapat memuatkan. Cuba lagi. | Could not load. Try again. |
| action.deliver_as_normal | Hantar seperti biasa | Deliver as normal |
| action.hold_at_hub | Tahan di hab | Hold at hub |
| action.redirect_pickup_point | Alih ke pusat ambil | Redirect to pickup point |
| action.redirect_new_address | Alih ke alamat baharu | Redirect to new address |
| action.escalate | Eskalasi | Escalate |
| status.open | Belum dihantar | Not dispatched |
| status.in_transit | Dalam perjalanan | In transit |
| status.held | Ditahan | Held |
| status.awaiting_buyer | Menunggu pembeli | Awaiting buyer |
| status.redirected | Dialihkan | Redirected |
| status.escalated | Dieskalasi | Escalated |
| status.delivered | Dihantar | Delivered |
| status.failed | Gagal | Failed |
| level.watch | Pantau | Watch |
| level.warning | Amaran | Warning |
| level.danger | Bahaya | Danger |
| type.flood | Banjir | Flood |
| type.road_closure | Jalan ditutup | Road closure |
| type.storm | Ribut | Storm |
| type.other | Lain-lain | Other |
| intent.still_here | Masih di alamat | Still at the address |
| intent.relocated | Sudah berpindah | Relocated |
| intent.unclear | Tidak jelas | Unclear |
| intent.complaint_or_money | Aduan atau wang | Complaint or money |

## Meja ops
| Kunci | BM | EN |
|---|---|---|
| ops.title | Meja ops | Ops desk |
| ops.map | Peta daerah | District map |
| ops.signals | Isyarat terkini | Latest signals |
| ops.signals.reading_at | Bacaan pada | Reading at |
| ops.signals.legend | A waspada · W amaran · D bahaya | A alert · W warning · D danger |
| ops.orders | Pesanan terjejas | Affected orders |
| ops.filter.state | Negeri | State |
| ops.filter.district | Daerah | District |
| ops.filter.action | Tindakan | Action |
| ops.filter.status | Status | Status |
| ops.filter.show_watch | Tunjuk pesanan berlabel pantau | Show watch-tagged |
| ops.table.show_more | Tunjuk lagi | Show more |
| ops.table.changed | Berubah: {change} | Changed: {change} |
| ops.table.change_reply | balasan pembeli dibaca sebagai {intent}, {action} | buyer reply read as {intent}, {action} |
| ops.table.change_playbook | {playbook} v{version}, {action} | {playbook} v{version}, {action} |
| ops.table.show_replanned | Tunjuk {count} yang dirancang semula | Show {count} replanned |
| ops.table.show_all | Tunjuk semua | Show all |
| ops.board.title | Daerah terganggu | Disrupted districts |
| ops.board.orders | Pesanan | Orders |
| ops.board.evidence.jps | {value} m, {level} pada {threshold} m | {value} m, {level} at {threshold} m |
| ops.board.evidence.jkm | PPS dibuka: {count} | Relief centres open: {count} |
| ops.board.evidence.evacuees | Mangsa dipindahkan: {count} | Evacuees: {count} |
| ops.headline.one | Amaran {type} di {districts} menjejaskan {orders}. | {type} warnings in {districts} put {orders} at risk. |
| ops.headline.many | Amaran rasmi di {districts} menjejaskan {orders}. | Official warnings in {districts} put {orders} at risk. |
| ops.headline.clear | Tiada daerah pada aras bahaya atau amaran sekarang. | No district is at danger or warning right now. |
| ops.response.asked | Pembeli ditanya, menunggu jawapan | Buyers asked, awaiting reply |
| ops.response.held | Ditahan di hab | Held at the hub |
| ops.response.redirected | Dialihkan | Redirected |
| ops.response.escalated | Perlu keputusan anda | Need your decision |
| ops.latest.title | Pesanan terkini yang Redah uruskan | Latest order Redah handled |
| ops.latest.open | Buka audit | Open audit |
| ops.floor.sources | {count} sumber rasmi, dibaca setiap 15 minit | {count} official sources, read every 15 minutes |
| ops.floor.others | Pesanan lain diteruskan seperti dirancang | Other orders continue as planned |
| ops.lane.asked | Tanya pembeli | Ask the buyer |
| ops.lane.held | Tahan di hab | Hold at hub |
| ops.lane.redirected | Pusat ambil | Pickup point |
| ops.lane.escalated | Manusia putuskan | Person decides |
| ops.lane.decide | Putuskan | Decide |
| ops.note.order | Pesanan | Order |
| ops.note.district | Daerah | District |
| ops.note.deliver | Hantar kepada | Deliver to |
| ops.note.log | Apa yang berlaku pada bungkusan ini | What happened to this parcel |
| ops.note.log.signal.jps | JPS {station}: {value} m, melepasi paras {level} | JPS {station}: {value} m, above the {level} level |
| ops.note.log.signal.jkm | JKM: {count} PPS dibuka di sini | JKM: {count} relief centres open here |
| ops.note.log.signal.met | MET: {title} | MET: {title} |
| ops.note.log.signal.bulletin | Buletin: {type} di {district} | Bulletin: {type} in {district} |
| ops.note.log.asked | Ditahan di hab. Pembeli ditanya dalam {language}. | Held at hub. Buyer asked in {language}. |
| ops.note.log.reply | Pembeli ({channel}): {reading} | Buyer ({channel}): {reading} |
| ops.note.log.playbook | Playbook {id} v{version}: {action} | Playbook {id} v{version}: {action} |
| ops.note.log.guard_pass | Semakan keselamatan lulus | Safety check passed |
| ops.note.log.guard_fail | Semakan keselamatan menolak: {reason} | Safety check refused: {reason} |
| ops.note.log.human | {name}: {note} | {name}: {note} |
| ops.note.channel.voice | suara | voice |
| ops.note.channel.text | teks | text |
| ops.note.reading.relocated | berpindah ke {place} | moved to {place} |
| ops.note.reading.still_here | masih di alamat | still at the address |
| ops.note.reading.unclear | tidak jelas | unclear |
| ops.note.reading.complaint_or_money | aduan atau wang | complaint or money |
| ops.lane.line.latest | terkini, ke {place} | latest, to {place} |
| ops.lane.line.escalated | {district}: {reason} | {district}: {reason} |
| ops.stamp.awaiting_buyer | Tahan · tanya | Hold · ask |
| ops.stamp.held | Ditahan | Held |
| ops.stamp.redirected | Dialihkan | Redirected |
| ops.stamp.escalated | Perlu manusia | Needs a person |
| ops.stamp.delivered | Hantar | Deliver |
| ops.stamp.approved | Diluluskan | Approved |
| ops.stamp.tested | Ujian {passed}/{total} | Tests {passed}/{total} |
| ops.stamp.evidence | Bukti | Evidence |
| lang.ms | bahasa Melayu | Malay |
| lang.en | bahasa Inggeris | English |
| count.districts.one | {count} daerah | {count} district |
| count.districts.other | {count} daerah | {count} districts |
| count.orders.one | {count} pesanan | {count} order |
| count.orders.other | {count} pesanan | {count} orders |
| ops.map.relief | PPS dibuka: {count} | Relief centres open: {count} |
| ops.map.legend_orders | Pesanan perlu tindakan | Orders needing action |
| ops.map.legend_relief | PPS dibuka | Relief centres open |
| ops.lead | Amaran banjir tidak bermaksud setiap jalan banjir. Redah bertanya setiap pembeli dahulu, kemudian menahan, mengalih atau menghantar pesanan mereka. | A flood warning does not mean every street is flooded. Redah asks each buyer first, then holds, redirects or delivers their order. |
| ops.time.title | {date} · pesanan berisiko, ikut jam | {date} · orders at risk, by hour |
| ops.time.now | Sekarang | Now |
| ops.time.latest | Terkini | Latest |
| ops.time.play | Main | Play |
| ops.time.pause | Jeda | Pause |
| ops.time.count | {count} pesanan | {count} orders |
| ops.time.viewing | {time} {date} · melihat main semula, tiada tindakan dijalankan · tekan {back} untuk kembali | {time} {date} · viewing the replay, nothing is applied · press {back} to return |
| ops.audit | Jejak audit | Audit trail |
| ops.audit.playbook | Playbook | Playbook |
| ops.audit.evidence | Bukti | Evidence |
| ops.audit.model_read | Model membaca: {intent} · {place} · {district} | Model read: {intent} · {place} · {district} |
| ops.audit.jkm_check | JKM {time}: {count} PPS dibuka di sana | JKM {time}: {count} relief centres open there |
| ops.queue | Barisan eskalasi | Escalation queue |
| ops.queue.resolve | Selesaikan | Resolve |
| ops.queue.note | Catatan | Note |
| ops.bulletin | Tampal buletin | Paste a bulletin |
| ops.bulletin.run | Baca buletin | Read bulletin |
| ops.bulletin.records | Rekod gangguan dijumpai | Disruption records found |
| ops.bulletin.needs_review | Perlu semakan | Needs review |
| ops.bulletin.no_playbook | Tiada playbook untuk jenis ini | No playbook for this type |
| ops.bulletin.write_playbook | Tulis playbook | Write a playbook |
| ops.bulletin.intent | Peraturan untuk jenis ini (dihantar kepada compiler) | Rule for this type (sent to the compiler) |
| ops.bulletin.recorded | Rekod daripada larian yang dirakam (model luar talian) | Records from the recorded run (model offline) |
| ops.bulletin.confidence_applied | Keyakinan {confidence}, melebihi {min}, digunakan | Confidence {confidence}, above {min}, applied |
| ops.bulletin.confidence_review | Keyakinan {confidence}, bawah {min}, perlu semakan | Confidence {confidence}, below {min}, needs review |
| ops.bulletin.confirm | Sahkan | Confirm |
| ops.bulletin.no_district | Perlu semakan: tiada daerah yang dikenali | Needs review: no known district |
| ops.bulletin.pasted | Buletin ditampal | Pasted bulletin |
| ops.bulletin.enabled | diaktifkan | enabled |
| ops.bulletin.none | Belum ada buletin ditampal | No bulletin pasted yet |
| ops.playbooks | Playbook | Playbooks |
| ops.playbooks.enable | Aktifkan | Enable |
| ops.playbooks.disable | Nyahaktifkan | Disable |
| ops.playbooks.approve | Luluskan | Approve |
| ops.playbooks.pr | Lihat pull request | View pull request |
| ops.compile.title | Larian compiler | Compile run |
| ops.compile.running | Codex sedang menulis playbook | Codex is writing the playbook |
| ops.compile.plan | Rancangan Codex | Codex's plan |
| ops.compile.wrote | Menulis {path} | Wrote {path} |
| ops.compile.ran | Menjalankan {command} (kod keluar {code}) | Ran {command} (exit code {code}) |
| ops.compile.summary | Ringkasan Codex | Codex's summary |
| ops.compile.guard | Hanya dua fail yang dibenarkan berubah | Only the two allowed files changed |
| ops.compile.tests | Ujian {passed}/{total} lulus | Tests {passed}/{total} passed |
| ops.compile.registry | Playbook didaftar, belum aktif | Playbook registered, not enabled |
| ops.compile.branch | Disimpan ke cawangan {branch} | Saved to branch {branch} |
| ops.compile.accept | {name} | {name} |
| ops.compile.enabled | Diaktifkan oleh {name} | Enabled by {name} |
| ops.compile.replanned | {orders} pesanan dirancang semula, {dates} tarikh janji baharu | {orders} orders replanned, {dates} new promise dates |
| ops.compile.failed | Gagal: {reason} | Failed: {reason} |
| ops.compile.kind.plan | Rancang | Plan |
| ops.compile.kind.file | Fail | File |
| ops.compile.kind.run | Jalan | Run |
| ops.compile.kind.tests | Ujian | Tests |
| ops.compile.kind.guard | Pengawal | Guard |
| ops.compile.kind.accept | Ujian kami | Team test |
| ops.compile.kind.registry | Daftar | Registry |
| ops.compile.kind.branch | Cawangan | Branch |
| ops.compile.kind.enabled | Aktif | Enabled |
| ops.compile.kind.failed | Gagal | Failed |
| ops.compile.view_code | Lihat kod | View code |
| ops.compile.code_title | Kod yang ditulis Codex | Code written by Codex |
| ops.compile.use_rehearsal | Guna larian 15:00 | Use the 15:00 run |
| ops.compile.replayed | Dimainkan semula dari larian 15:00, PR #{pr} | Replayed from the 15:00 run, PR #{pr} |
| ops.compile.code_readonly | Baca sahaja. Diaktifkan hanya selepas ujian penerimaan pasukan lulus. | Read-only. Enabled only after the team's acceptance tests pass. |
| ops.accept.b1 | Daerah yang dinamakan: tahan di hab, tarikh ikut peraturan | Named districts: hold at hub, date by the rule |
| ops.accept.b2 | Daerah lain: tiada cadangan | Other districts: no proposal |
| ops.accept.b3 | Rekod tamat: tiada tindakan | Ended record: no action |
| ops.accept.b4 | Dua larian: tiada tindakan berganda | Two runs: no repeated action |
| ops.accept.b5 | Guard kekal; tiada wang | Guard still holds; no money |
| ops.replay | Keputusan replay terakhir | Last replay results |
| ops.replay.failed_attempts | Cubaan hantar gagal | Failed delivery attempts |
| ops.replay.avoided | Dielak berbanding | Avoided versus |
| ops.replay.no_human | Selesai tanpa manusia | Resolved without a human |
| ops.replay.late | Pesanan lewat | Late orders |
| ops.replay.policy.agent | Redah | Redah |
| ops.replay.policy.deliver_anyway | Hantar juga | Deliver anyway |
| ops.replay.policy.hold_all | Tahan semua | Hold everything |
| ops.replay.point | {failed} gagal · {late} lewat | {failed} failed · {late} late |
| ops.replay.better | kurang kedua-duanya ↙ | fewer of both ↙ |
| ops.replay.no_human_line | {share} selesai tanpa pegawai · {escalations} dihantar kepada pegawai, dengan perbualan | {share} resolved without a person · {escalations} sent to a person, with the thread |
| ops.replay.avoided_vs | kurang cubaan gagal berbanding {policy} | fewer failed attempts than {policy} |
| ops.replay.fewer_late | kurang pesanan lewat berbanding {policy} | fewer late orders than {policy} |
| ops.lane.cause.reply | balasan pembeli | buyer reply |
| ops.replay.instead | {ours} dan bukan {theirs} | {ours} instead of {theirs} |
| ops.replay.sim | Tetingkap rakaman {window} · {orders} pesanan sintetik · simulasi: kadar gagal kurier dari config/sim.json (bahaya {danger}, amaran {warning}) | Recorded window {window} · {orders} synthetic orders · a simulation: courier failure rates from config/sim.json (danger {danger}, warning {warning}) |

## Penjual
| Kunci | BM | EN |
|---|---|---|
| seller.title | Pesanan anda yang terjejas | Your affected orders |
| seller.signal | Isyarat | Signal |
| seller.action | Tindakan | Action |
| seller.messages | Mesej kepada pembeli | Messages to buyer |
| seller.promise_before | Tarikh janji asal | Original promise date |
| seller.promise_after | Tarikh janji baharu | New promise date |
| seller.pack | Muat turun pek rayuan | Download appeal pack |
| seller.label | Penjual | Seller |
| seller.facts | {orders} pesanan terjejas · {districts} daerah · {date} | {orders} affected orders · {districts} districts · {date} |
| seller.order | Pesanan | Order |
| seller.destination | Destinasi | Destination |
| seller.buyer | Pembeli | Buyer |
| seller.promise | Tarikh janji | Promise date |
| seller.cited | Isyarat yang dipetik | Signals cited |
| seller.from_audit | Setiap baris datang dari jejak audit: bacaan rasmi dengan masanya, playbook dan versi yang memutuskan, semakan keselamatan, dan kata pembeli. | Every line comes from the audit trail: the official reading with its time, the playbook and version that decided, the safety check, and what the buyer said. |

## Sembang pembeli
| Kunci | BM | EN |
|---|---|---|
| chat.title | Mesej tentang pesanan anda | Messages about your order |
| chat.reply | Balas | Reply |
| chat.placeholder | Tulis balasan | Write a reply |
| chat.escalated | Seorang pegawai akan menghubungi anda. | A staff member will contact you. |

## Templat mesej (config/templates.json)
| Templat | BM | EN |
|---|---|---|
| ask_still_here | Hai {buyer_name}, pesanan {order_id} ({items}) dijadualkan ke {district}. Kawasan itu sedang mengalami {disruption}. Adakah anda masih di alamat {address_line}? Balas "ya" atau beritahu lokasi anda sekarang. (Mesej automatik; lokasi anda hanya digunakan untuk pesanan ini.) | Hi {buyer_name}, order {order_id} ({items}) is on its way to {district}. That area is affected by {disruption}. Are you still at {address_line}? Reply "yes" or tell us where you are now. (Automated message; your location is used only for this order.) |
| new_promise_date | Hai {buyer_name}, pesanan {order_id} ditahan di hab kerana {disruption}. Tarikh penghantaran baharu: {promise_date}. Tiada tindakan diperlukan. | Hi {buyer_name}, order {order_id} is held at the hub because of {disruption}. New delivery date: {promise_date}. No action needed. |
| confirm_redirect | Terima kasih. Pesanan {order_id} akan dihantar ke {new_place}. Tarikh: {promise_date}. | Thank you. Order {order_id} will be delivered to {new_place}. Date: {promise_date}. |
| confirm_deliver | Terima kasih. Pesanan {order_id} diteruskan seperti biasa. | Thank you. Order {order_id} continues as planned. |
| confirm_hold | Terima kasih. Pesanan {order_id} kekal di hab selagi {district} terjejas oleh {disruption}; tiada penghantaran ke kawasan itu buat masa ini. Tarikh: {promise_date}. | Thank you. Order {order_id} stays at the hub while {district} is affected by {disruption}; nothing is delivered into that area for now. Date: {promise_date}. |
| escalated | Terima kasih. Seorang pegawai akan menghubungi anda tentang pesanan {order_id}. | Thank you. A staff member will contact you about order {order_id}. |

## Pek rayuan (Pack)
| Kunci | BM | EN |
|---|---|---|
| pack.title | Pek bukti gangguan penghantaran | Delivery disruption evidence pack |
| pack.period | Tempoh | Period |
| pack.orders | Pesanan terjejas | Affected orders |
| pack.signals | Isyarat awam yang dirujuk | Public signals referenced |
| pack.source | Sumber | Source |
| pack.reading_time | Masa bacaan | Reading time |
| pack.messages | Log mesej | Message log |
| pack.generated | Dijana oleh Redah pada | Generated by Redah on |
| pack.download_md | Muat turun Markdown | Download Markdown |
