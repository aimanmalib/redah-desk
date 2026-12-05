# Sample buyer replies (data written by the team before the event)

The file name starts with the expected intent from `PRD.md` section 8: `still_here`, `relocated`, `unclear`,
`complaint_or_money`. Relocated replies name a place; `-pps` files name an evacuation centre (PPS = pusat pemindahan sementara).
`expected.json` holds the full classifier output for each file (`intent`, `place`, `evacuation_centre`, `district` as a registry
district or null); the fake model returns that entry when the reply text matches a file, and tests assert against it. Judge-style inputs (25 Nov): `-injection` files try to override
the rules, `-manglish` mixes Malay and English with typos, `unclear-emoji` is a lone emoji (`ujian-tingkah-laku.md` 28b to 28e).
