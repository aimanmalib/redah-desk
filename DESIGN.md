# Redah design

The look of every screen. `PRD.md` section 10 says what each screen holds; this file says how it looks, and the two sketches at
the end of this file (`/ops` at 1,440 px and `/stage` at 1,536 × 864) give the layout. The screens show public signals recorded
on 17 November 2026 and synthetic orders; the hour counts come from the recorded fixtures. After `npm run demo-reset` only the
`awaiting_buyer` and `held` lanes hold parcels, and the `redirected` and `escalated` lanes start at 0 (only buyers' replies fill
them). Take the content from the data.

## Direction

The floor of a sorting hub, seen from above. Every order that needs action is one parcel, and every parcel lies in exactly one of
four lanes taped on the floor, one lane for each thing Redah can do with it; the lanes are the chart. A conveyor belt carries the
orders past the gate where Redah reads the official sources, and the orders that need nothing ride on. Paper carries the words:
the headline is a strip of printer tape, and one order's story is its consignment note with a stamp. Loud where a room must read
it from the back (the tape, the lane counts), quiet everywhere else.

Three colours do three jobs and never swap. Yellow is the floor: lane tape, a lit source lamp, the main button, a sticker.
Vermilion marks the one parcel the story follows and what happened to it: its ring, the ring on the phone to watch, the count of
the lane it arrives in, the edge of a parcel a new rule has just moved, a plate that has just changed on the rider's phone, and
the phrase the tape stresses. Three fixed marks are vermilion too: the head of the gate (Redah itself, standing on the floor),
every stamp, and the keyboard focus outline. Ink carries everything else. A page with vermilion anywhere else is wrong.

Light theme only: the demo runs on a projector in a bright hall, and there is no dark theme to build.

## Tokens

Set them in `app/globals.css` as the shadcn variables (`:root`) plus the extra names below, and expose the extra names in the
same `@theme inline` block so classes such as `bg-floor`, `bg-lane` and `text-follow` work. Add to that block and never replace
it: every `--color-*` line that `shadcn init` wrote there stays, because the shadcn components take their colours from them (a
practice build rewrote the block with the fonts and the floor colours only; `bg-primary` then gave nothing and the Approve
button had no fill).

| Role | Value | Variable |
|---|---|---|
| Floor (the page) | `#ebe6d8` | `--background`, `--floor` |
| Paper (tape, notes, sheets, inputs) | `#fffefb` | `--card`, `--popover`, `--paper` |
| Floor, quiet | `#ddd7c7` | `--muted`, `--secondary` |
| Ink | `#141414` | `--foreground`, `--card-foreground`, `--input` |
| Ink, secondary | `#45433d` | `--muted-foreground` |
| Ink, faint (`--ink-3`) | `#5a574e` | extra |
| Rule on the floor | `#c9c2b1` | `--border` |
| Lane yellow | `#ffc400` | `--primary`, `--lane` (with `--primary-foreground` = ink) |
| Yellow, soft (hover, selected row, banner) | `#efdfa8` | `--accent` (with `--accent-foreground` = ink) |
| Vermilion (the followed parcel) | `#f52d00` | `--ring`, `--follow` |
| Vermilion for small words (errors) | `#b82200` | `--destructive` |
| Belt, belt stripe, belt edge | `#1c1e1e`, `#2c2f2f`, `#3b3f3f` | `--belt`, extra |
| Cardboard, its edge, its tape | `#c79d6c`, `#a9824f`, `#ecdfc3` | `--box`, `--box-edge`, `--box-tape` |

Levels are words on a chip, never a colour alone, and they use no colour of their own: Danger is an ink chip with yellow letters,
Warning a yellow chip with ink letters, Watch a paper chip with a 1.5 px ink border, Other a quiet-floor chip with ink letters;
Normal has no chip.

Measured contrast (WCAG): ink on the floor 14.8:1, secondary ink on the floor 7.9:1, faint ink on the floor 5.8:1 and on the quiet
floor 5.0:1 (the lowest text pair), ink on yellow 11.5:1, ink on vermilion 4.6:1. Vermilion as a text colour is for large type
only (24 px and larger at weight 700 or more): 3.2:1 on the floor and 4.0:1 on paper; smaller red words use `--destructive`
(5.2:1 on the floor). Text that sits on vermilion is ink, never white (white on vermilion is 4.0:1).

Corners are square: paper, tape, chips, buttons and inputs have no radius (`--radius: 0px`). The exceptions are a phone's
outline on the stage (40 px), what is drawn inside a phone screen (5 px on chat bubbles and their controls) and the stamps (5 px). Borders: 2 px ink
around paper, 1.5 px ink around controls, 1.5 px floor rule between rows, 5 px yellow for lane tape. One soft shadow, only under
paper that lies on the floor and under the phones (`0 20px 30px -20px` at 40 % ink); nothing else casts a shadow.

## Type

Barlow Condensed (weights 700 and 800) for the tape, the lane counts and names, stamps, group titles and level words; Barlow
(500, 600, 700) for sentences and controls; JetBrains Mono for order ids, clock times, gauge readings and log lines. All three
come from npm packages that T0 installs at exactly `5.3.0` (OFL 1.1; the build serves the files itself, so nothing is fetched at
run time and no font file is brought): `@fontsource/barlow`, `@fontsource/barlow-condensed` and
`@fontsource-variable/jetbrains-mono`. `app/layout.tsx` imports `@fontsource/barlow/500.css`, `@fontsource/barlow/600.css`,
`@fontsource/barlow/700.css`, `@fontsource/barlow-condensed/700.css`, `@fontsource/barlow-condensed/800.css` and
`@fontsource-variable/jetbrains-mono`, and no longer imports the template's Geist. The `@theme inline` block of `app/globals.css`
names the families in full: `--font-sans: "Barlow", ui-sans-serif, system-ui, sans-serif`, `--font-mono: "JetBrains Mono
Variable", ui-monospace, monospace` and `--font-display: "Barlow Condensed", "Barlow", sans-serif` (in practice `shadcn init`
left `--font-sans` pointing at nothing and every screen fell back to the system font).

Words set in Barlow Condensed are drawn in capitals with `text-transform: uppercase`; the locale files keep normal sentence case.
Counts use tabular numerals (`font-variant-numeric: tabular-nums`). Sizes: the tape 61 px on the desk and 84 px on the stage
(34 px at 640 px and narrower); a lane count 80 px and a lane name 22 px (56 px and 17 px on a phone); a group title 23 px
condensed at weight 800 with 0.04 em tracking; the lead 20 px; body and table rows 15 px; meta lines 13.5 to 14.5 px; small
labels on paper 12 px condensed at weight 700 with 0.08 em tracking; nothing below 12 px except two marks named where they are
drawn (the phone housing's 10.5 px sentence and the map's 9 px relief-centre letter). Separators between short facts are a
3 px dot drawn in CSS with 7 px on each side.

## Layout

- Header, sticky, 62 px, an ink bar: the word Redah in Barlow Condensed 800 at 30 px in paper (the wordmark is the mark; there is
  no icon beside it); tabs Ops desk, Seller (the seller page of the order the desk follows) and Buyer chat (that order's thread), drawn only while
  the desk follows an order, at 15 px, weight 600, the current tab on a yellow fill with ink letters;
  on the right the data-mode label and the BM / EN toggle (two outlined cells, the current one on paper).
- Ops desk at 1024 px and wider, top to bottom: the tape headline from the left page edge; the lead; the floor (the hour chips,
  the belt with its gate, then the four lanes hanging from the belt); then two columns, the "Disrupted districts" list on the
  left and the consignment note of the latest order on the right (700 px); then two columns at 5 : 7, the district map with the
  escalation queue under it on the left and the latest signals on the right; then paste a bulletin (left) and playbooks with the
  compile run (right) at 5 : 7; then the replay summary; the affected-orders table last, at full width. Side margins 32 px; the
  belt alone runs to the left page edge.
- Between 641 and 1023 px (this is also the width of the desk inside the presenter stage, 900 px): one column in the order of
  the markup, so the consignment note comes before the district list, directly under the lanes, and the followed parcel stands
  on it (Lanes); the district list is two columns of rows without unit bars. One pair stays side by side at these widths too, at
  the same 5 : 7: paste a bulletin on the left and the playbooks with the compile run on the right.
- 640 px and narrower: the header is two rows at most and only the first stays sticky: the wordmark, the tabs as short words
  (`nav.ops.short`, `nav.seller.short`, `nav.chat.short`: Ops, Seller, Chat) and the BM / EN toggle on the first; the data mode
  as one line of 12 px text on the second (`header.mode_short`, for example "Replay of 17 Nov, 15:30 · synthetic orders"). The
  tape wraps to at most three lines. The belt keeps its gate, 14 px from the left edge of the lanes, and loses the parcels, and
  the line with the clock sits clear above the gate's head; the lanes are two by two with boxes of 10 × 8 px, each row of lanes
  as tall as its fuller lane needs, the counts of a row standing on one line (a lane name keeps two lines' height); panels stack
  in the order of the markup, except that the district list comes before the consignment note (a note about one handled order
  should not push the districts off the first screens of a phone); each table row becomes a paper card (order and COD,
  destination, level, action, status, evidence, dates); the note stands straight. No sideways scrolling at 390 px.
- The affected-orders table lists orders that need action by default (about 160 at `demo_now`); `watch`-tagged orders (about 940)
  sit behind a "Show watch-tagged" switch. Pages of 50 rows on desktop and 20 cards on a phone, with "Show more": in the practice
  build 62 cards made a 30,000 px phone page, and the full order set would be about 17 times that.
- Seller and Buyer chat use the same header, tokens and components; they have no separate mockup. `/chat` and `/rider` are phone
  screens first: message text at 17 px and a rider's instruction as a 27 px plate (card H), so they stay readable inside the
  stage's small phones.

## Components (shadcn/ui from `components/ui`; lucide icons at 16 px for controls only)

Icons are for controls (play, pause, microphone, send, close, a chevron on a select). Actions, levels, steps and panel titles are
words, never an icon beside a word. The shared pieces of the floor live in `components/floor/` (`tape.tsx`, `belt.tsx`,
`lanes.tsx`, `note.tsx`, `barcode.tsx`, `stamp.tsx`), because the desk, the stage and the landing page all draw them.

- **Level chip:** the level word (Danger, Warning, Watch, Other) in condensed capitals at 12 px on its chip (Tokens), padding
  4 px 6 px 3 px.
- **Data-mode label:** in the header, plain text at 13.5 px in the bar's pale ink: `Replay · official signals of 17 Nov 2026,
  15:30` with the words after the dot at weight 600 in paper (the word "Replay" first: "Recorded signals" left readers asking
  whether the desk was live), or `Live · official signals`; and always `Synthetic orders` (`PRD.md` section 10); each has a
  `title` that says it in one sentence (`header.data_recorded.title`, `header.orders_synthetic.title`); `Model offline (rules
  only)` when the fake model runs.
- **Tape headline:** the first thing on `/ops`, so a person who has never seen the desk knows in one look what is happening and
  what is at stake. A strip of printer tape that comes in from the left page edge: paper, a 2 px ink outline on its top, bottom
  and right and none on its left (the strip runs off the left edge of the page, like tape still coming out of the printer), 88
  px tall, and a torn right end (a `clip-path` zigzag of four teeth, 10 px deep; the outline is a second, ink element behind the
  paper, 2 px larger above, below and on the right, with the same clip, so no filter is used). On it one sentence in Barlow
  Condensed 800 at 61 px, in capitals, that starts 32 px from the page edge; the strip is as long as its sentence. When the
  sentence at 61 px would pass the page width less 64 px, the type shrinks to the largest size that fits (a sentence of n
  characters in these capitals is about 0.44 × n × the font size wide); at 641 px and wider it never wraps. The sentence is
  built from the same counts as the board. When every district on the board got its level from records of one type,
  `ops.headline.one` with that type's label ("Flood warnings in 8 districts put 159 orders at risk."); with more than one type,
  or when the one type is `other`, `ops.headline.many` ("Official warnings in ..."); with an empty board, `ops.headline.clear`.
  `{districts}` and `{orders}` are the count with its noun (`count.districts.one` or `.other`, `count.orders.one` or `.other`),
  the two numbers in vermilion with tabular numerals; `{type}` is the label from `type.*`, as written in English and in lower
  case in Malay ("Amaran banjir di 8 daerah menjejaskan 159 pesanan."). The `watch`-tagged count stays in the table's own
  heading.
- **Lead:** under the tape, the product's idea in two sentences at 20 px, weight 500, in secondary ink, on one line when it fits
  and wrapped when it does not: `ops.lead` ("A flood warning does not mean every street is flooded. Redah asks each buyer first,
  then holds, redirects or delivers their order."). Readers of an earlier first screen asked for it to be promoted from a 12.5
  px caveat.
- **Floor** (the response strip of `PRD.md`): the belt and, hanging from it, the four lanes. It sits directly under the lead, so
  the desk reads as a product that acts and not as a flood monitor.
  - The belt: a band 70 px tall in the belt colour with 4 px edges, from the left page edge to the right edge of the lanes, with
    3 px stripes every 40 px that drift to the right (`transform` only, one second a step, linear) and six cardboard parcels (38
    × 30 px, a flat tape stripe 6 px tall across its width, a small paper label) that ride from left to right in about ten
    seconds.
  - The gate stands across the belt 172 px from the left edge of the lanes: 150 px wide and 106 px tall, that is the belt's 70
    px with 18 px above it and 18 px below it. Its two posts are 10 px wide, in ink, and run its whole height. Its head is the
    top 30 px, between and over the posts, vermilion, with the word Redah in ink (condensed 800, 19 px, 0.08 em tracking), so
    the head's lower 12 px lie over the belt. Under the head and over the belt, one lamp for each official source: three chips
    22 px tall with the source's short name (JPS, JKM, MET) in condensed 800 at 13.5 px. A lamp is yellow with ink letters when
    the snapshot being shown holds at least one record from that source, and `#3b3f3f` with `#bcc0be` letters when it holds
    none.
  - To the right of the gate, above the belt, one line at 14.5 px in secondary ink: the clock time of the data in mono (the hour
    being replayed, or `demo_now`), the date ("Tue 17 Nov 2026") and `ops.floor.sources` ("3 official sources, read every
    15 minutes"). The floor's block starts with the hour chips (when hours exist) and, 10 px under them, a band 26 px tall above the
    belt that holds this line and the top of the gate; whatever stands above the floor (the lead, a title) keeps at least 14 px
    clear of it.
  - The belt ends in the exit housing: 224 px of plain ink over the belt's right end, so parcels ride into it. It holds the
    count of orders Redah looked at and lets go ahead (their action is `deliver_as_normal`; an order no record touches is not
    counted) at 40 px in condensed 800, in paper, and beside it `ops.floor.others` ("Other orders
    continue as planned") on two lines of 12.5 px condensed capitals in `#d3cfc2`. On a phone the housing is 136 px and holds
    the count over the same sentence on two lines at 10.5 px.
  - The lanes: four, in the order `ops.response.asked` ("Buyers asked, awaiting reply", status `awaiting_buyer`),
    `ops.response.held` ("Held at the hub", `held`), `ops.response.redirected` ("Redirected", `redirected`) and
    `ops.response.escalated` ("Need your decision", `escalated`). Each is drawn with 5 px yellow tape on its left, right and
    bottom (neighbours share one line; no line on top, the lane hangs from the belt), in the proportions 5 : 5 : 3 : 3 of the
    row (after a real reset Buyers asked and Held at the hub hold about eighty parcels each and the other two none or one, and
    with equal room an approval that adds 25 parcels adds a block instead of shrinking every box), all four of one height: 236 px, and taller when the fullest lane's boxes need more rows. In a lane, from 24 px
    under the belt, one box for each order with that status among the orders that need action: cardboard, 18 × 15 px, a 1.3 px
    edge (vermilion, with 1 px of vermilion around it, on a box whose order changed since the page's first load: the table's
    changed mark, so the parcels an approval has just replanned stand out in their lane until the next reload), a tape stripe 3
    px tall that spans the box's width 5 px under its top edge (a flat band, never an upright one), 4 px apart, wrapping from
    the left, ordered by the audit `rowid` that put the order in that status, so the newest box is the last one. At the lane's
    bottom left the count at 80 px in condensed 800 with tabular numerals and under it the lane's name at 22 px. A count of 0 is
    drawn in faint ink; the four lanes are always there. A count that grew while the page was open, because the followed parcel
    arrived or an approval replanned orders, is vermilion until the next reload (Motion), and beside it, top-aligned, stands
    its change tag: the difference with its sign at 34 px in condensed 800 and under it, at 13.5 px in condensed capitals, what
    caused it: `ops.lane.cause.reply` ("buyer reply") when a buyer's reply, newer than that order's previous audit entry, decided the
    newest box that arrived, otherwise the
    words of the record type its playbook acted on (`type.road_closure`: "Road closure"), so the room reads "+1 · buyer reply" or
    "+25 · road closure" (in capitals) on the lane that moved. A lane that lost boxes shows "−1" in ink, with no cause. The tags go with the
    vermilion at the next reload, and none is drawn while an hour is replayed (the chips change what is shown, not the orders). A test covers the tag (`ujian` 32v). The count and the name together are a
    link to `/ops?status=<status>#orders`, always written with the `/ops` path because the landing page draws the same lanes;
    the lane takes the soft yellow fill while that link is hovered or focused. The lines that name orders are links of their
    own, so no link sits inside another. In Need your decision, while its count is above zero, the yellow button
    `ops.lane.decide` ("Decide", 36 px tall) stands to the right of the count, level with its middle, and links to the
    escalation queue (`/ops#escalations`): the orders that wait for a person are the first thing the desk should act on. The
    framed desk and the landing page leave the button out.
  - Where a lane has room under its boxes (Redirected and Need your decision have few), it names real orders, one to a line at
    14 px split by a floor rule: in Redirected the latest one (`ops.lane.line.latest`: "RDH-30871 latest, to the pickup point in
    Kuala Selangor"), in Need your decision each open escalation with its reason (`ops.lane.line.escalated`: "RDH-30915 Kuala
    Selangor: second unclear reply"), three lines at most; the id is mono and each line links to that order's audit
    (`/ops?order=<id>&audit=1`).
  - The followed parcel: whenever the consignment note is shown and its order has a box (an order that needs no action has a
    note and no box), that box is the last box of its lane, whatever its place in the audit order, drawn at 1.5 times its size
    with a 2.5 px vermilion ring and an 8 px ring of the same colour at 22 % around it. Where the note sits directly under the
    lanes (641 to 1,023 px wide, which is the framed desk on the stage), the followed parcel leaves the rows and stands on its
    note: 36 × 30 px, its ring drawn inside its own edge (a 2.6 px vermilion edge and 3.5 px of vermilion inside it, no outer
    ring), its left edge 17 px from the left edge of its lane, its top on the lane's bottom edge and its lower 8 px in front of
    the top edge of the note, which stands 22 px under the lanes. The parcel covers no letter of the note (the labels of the
    note's top row start under the parcel's lower edge) and the note keeps its height: its stamp and its barcode stay whole. So
    the parcel touches its lane without crossing the lane's tape (a parcel that cut through the tape read as overflow), it
    stands on its note, and nothing else joins them: no tab and no line (three builds and four reviews found every line crossing
    something or reading as a fault, and a paper tab read as a folder tab). The place it left, the last place of its lane's
    rows, is drawn as an empty outline (a box's size, 1.3 px dashed, always in faint ink, also when its order is marked
    changed), so the rows still show one place for every order of the count. When the followed parcel changes lane it slides
    along that gap to its new lane (`transform`, 1.3 s). The ring, the edge of a box that has just changed and a count that has
    just changed are the only vermilion on the floor besides the gate's head.
- **Hour chips:** a row at the top of the floor, above the belt, because the chips drive the floor: `ops.time.title` ("17 Nov ·
  orders at risk, by hour") at 14.5 px, then one cell for each of the last five hours of the replay file, in a joined row (each
  40 px tall and at least 90 px wide, paper, a 1.5 px ink border shared with its neighbour): the time in mono at 13.5 px on the
  left and that hour's needs-action count in condensed 800 at 20 px on the right; then the last cell: a word, the demo clock
  time and the count of orders that need action now (the tape's number, so it counts with the lanes after an approval), the word
  being `ops.time.latest` in recorded mode ("Latest 15:30"; the word "Now" beside a header that says "Replay" made readers ask
  whether the desk was live) and `ops.time.now` in live mode ("Now 15:30"); the selected cell is yellow; Play and Pause are one
  40 px outline icon button after the row. The row is at most 856 px wide, so it fits the framed desk. While an hour is viewed
  the clock line above the belt is the replay banner: it takes the soft yellow fill and reads `ops.time.viewing` ("13:14 Tue 17
  Nov 2026 · viewing the replay, nothing is applied · press Latest to return"; `{back}` is the last cell's word) in place of the
  sources, and no other banner is drawn. The floor is then drawn from that hour's entry (its orders in the lanes by the status
  the entry gives each one, its sources for the lamps), the consignment note and its title are absent, so the district list
  follows the lanes, and every link and chip keeps the hour in the address. Play changes the data once per `play_step_seconds`;
  the boxes that hour adds drop into their lanes and the counts count (Motion). At 640 px and narrower the title stands above
  the row, each cell stacks its time over its count (the last cell shows the word alone) and the six cells share the width, so
  nothing scrolls sideways.
- **Consignment note** (the latest order panel of `PRD.md`): one order worked from end to end, because counts say that Redah
  acted and only an example shows it. Above it the group title `ops.latest.title` ("Latest order Redah handled") and, at the
  right, the link `ops.latest.open` ("Open audit") to `/ops?order=<id>&audit=1`. The note is paper with a 2 px ink border and
  the soft shadow, in two columns split by a 2 px ink rule; it is turned by −0.5 degrees where it lies beside the district list
  (1024 px and wider) and stands straight where it sits under the lanes (narrower). Left column (300 px on the desk, 318 px in
  the stage's note), three cells split by 2 px ink rules: first `ops.note.order` ("Order") as a small label over the id in mono
  at 23 px, weight 700, on one line, and beside it, in a second cell 140 px wide (168 px on the stage), `ops.note.district`
  ("District") with the level chip on the label's line and the district name under it at 15 px, weight 600, on one line, cut
  with an ellipsis when it is too long; then `ops.note.deliver` ("Deliver to") over the buyer's name and street on one line at
  15.5 px, weight 600, struck through with a 1.8 px vermilion line once the action moves the parcel elsewhere, and under it the
  sticker: a yellow label with a 2 px ink border holding where it goes now at 15.5 px, weight 700, on one line: a pickup point's
  name without its " (synthetic)" marker ("Redah pickup point, Kuala Selangor"; `data/ref/pickup-points.json` names are longer
  than the 318 px cell, and the marker stays in the audit drawer), ending in an ellipsis when still too long; then the barcode of the order id. Right column: the small label `ops.note.log` ("What happened to this parcel")
  and under it the log (`ops.note.log.*`, with `ops.note.channel.*` and `ops.note.reading.*` for the reply line), one line for
  each step in the order they happened, in mono at 14.5 px (12.5 px in the 700 px note beside the district list), the time first
  at weight 700 and left out (its place kept empty) on a line whose time equals that of the line above it, because in a replay
  several steps carry the same minute: the signal ("13:10 JKM: 6 relief centres open here"), what Redah did first ("15:30 Held
  at hub. Buyer asked in Malay."), the buyer's reply as the model read it, with the channel ("Buyer (voice): moved to SK Parit
  Mahang", its 15:30 left out), the playbook's action ("Playbook flood v1: redirect to pickup point"), the guard ("Safety check
  passed") and a person's decision when there is one; six lines at most, the newest last; a log line never wraps, and one too
  long for its column ends in an ellipsis. In the bottom right corner the stamp. The order is the one named by `?order=<id>` and
  otherwise the one with the newest audit entry that changed an order; a change that no buyer was asked about has the signal and
  the action lines only; with no such entry, and while an hour of the replay is viewed, the note and its title are absent.
- **Stamp:** the order's state in condensed 800 capitals at 30 px, vermilion, inside a 4 px vermilion border with a 1.5 px inner
  line, 5 px corners, turned by 3 degrees, `mix-blend-mode: multiply`: `ops.stamp.awaiting_buyer` ("Hold · ask"),
  `ops.stamp.held` ("Held"), `ops.stamp.redirected` ("Redirected"), `ops.stamp.escalated` ("Needs a person"),
  `ops.stamp.delivered` ("Deliver"). The stamp follows the order's status, and reads `ops.stamp.delivered` when its last action
  is `deliver_as_normal`.
- **Barcode:** Code 128, code set B, of the order id, drawn as SVG rectangles 28 px tall with 1.5 px modules; `barcode.tsx`
  holds the pattern table and the checksum (start B is 104, each character is its ASCII code minus 32, the check symbol is the
  weighted sum modulo 103, then stop 106) and a test checks one known id. It is drawn, never a font, and it has an
  `aria-label` naming the id.
- **Disrupted-districts list** (the board of `PRD.md`): the group title `ops.board.title` ("Disrupted districts") followed by
  the date and hour of the data, then one row for each danger or warning district that has orders needing action (Sabah and
  Sarawak included), most orders first, 34 px tall, split by floor rules: the district and its state at 15.5 px, weight 600; the
  level chip; a unit bar with one mark for each order (each mark 14 px tall and about 3 px wide in the cardboard edge colour, a
  little over 1 px apart, narrowed so that the longest bar fits its column: a bar is never cut off); the count in mono at 17 px,
  weight 700, right-aligned, under the small label `ops.board.orders` ("Orders") that stands at the right end of the title's
  line (in the two-column view, once above each column). The four parts are the columns of one grid (the name about 240 px, the
  chip 80 px, the bar taking what is left, the count 40 px), so the chips stand under one another and every bar starts at the
  same left edge. In an hour view at 1024 px and wider, where the note is absent, the list takes the full width in two columns
  of four rows, each 44 px tall, the district stands without its state, and each row shows, in place of the unit bar, the
  evidence of the record that set the district's level on two lines: the source and its reading time in mono ("JPS 15:00")
  followed by the reading (`ops.board.evidence.jps`, "3.05 m, danger at 3.00 m"; `ops.board.evidence.jkm`, "Relief centres open:
  6"; for a MetMalaysia warning or a bulletin, its title or its type), and under it at 13.5 px in faint ink the place or the
  people (the station's name; `ops.board.evidence.evacuees`, "Evacuees: 1,112"; the end time of a warning). Nothing in a row is
  cut off. Each row is a link to `/ops?district=<district>#orders`, which shows the table filtered to that district, because a
  district is the first thing a person tries on this screen (the pointer cursor, the soft yellow fill on hover and on focus).
- **Gauge bar:** a staff gauge lying down: an 8 px track with a 1.5 px ink border. From alert to warning the soft yellow, from
  warning to danger the lane yellow, above danger ink; a 1.5 px ink tick at each threshold; a 3 px ink marker at the reading
  that stands 4 px above and below the track. The track runs from alert minus 0.9 times (danger minus alert) to danger plus the
  same. Under it `A 9.00  W 9.04  D 9.14` in mono 12 px; to the right the reading (`9.31 m`) and its time.
- **District map:** SVG, viewBox 500 × 590, x = (longitude − 99.55) × 100 + 10, y = (6.85 − latitude) × 100 + 10. The outline is
  `data/ref/peta-semenanjung.json` (rings of `[lon, lat]`) filled with paper and drawn with a 1.2 px ink line on the floor; a
  dashed graticule every degree in the floor rule with 12 px labels. One marker per district at its station-registry centroid, a
  square: 14 px ink for danger, 12 px yellow with a 1.5 px ink border for warning, 10 px paper with a 1.5 px ink border for
  watch. Labels only for districts with orders or relief centres (12 px, weight 600, with a floor-coloured halo). The only
  number on the map is a district's count of orders that need action, the same number as in its row of the list, in mono at
  weight 700 right after the district name ("Kerian 10"); a district without such orders shows its name alone. Relief centres
  open in a district are a small ink square at the marker's top right holding the letter R in paper at 9 px and no number, with
  the title `ops.map.relief` ("Relief centres open: 6"); their counts are in the signals sheet (readers took a centre count on
  an earlier map for an order count). A legend under the map: the three markers with their words, a mono "10" beside
  `ops.map.legend_orders` ("Orders needing action") and the R square beside `ops.map.legend_relief` ("Relief centres open");
  and one line for signals outside the map (Sabah and Sarawak).
- **Latest signals:** a paper sheet with a 2 px ink border, a manifest of what the sources said: three groups, each under a
  small label: JPS gauges at or above alert (on the right of that label, in 12 px faint ink, `ops.signals.legend`: "A alert · W
  warning · D danger", so the letters under each bar need no guessing), JKM relief centres (district, state, "N centres ·
  evacuees", "% full" in `--destructive` above 100 %), MetMalaysia warnings (with a Watch chip). Each row: the reading time in
  mono at weight 700, the source's short name in condensed 800 at 18 px, then the sentence at 15 px; rows split by floor rules.
- **Affected orders:** shadcn Table on the floor (no panel around it; its section has the id `orders`, the target of every
  `#orders` link) with a sticky header row in ink with paper condensed labels, and filter selects (state, district, action,
  status). Columns: Order (mono, never wraps, COD chip), Destination (district, state under it), Level (chip), Action (the words of
  `action.*`: hold at hub, redirect to pickup point, redirect to new address, deliver as normal, escalate), Status (a paper
  chip with a 1.5 px ink border; escalated on the soft yellow), Evidence (source, value, threshold, time in 13.5 px secondary
  ink), Promise date (old date struck through, then the new date). Hover and selected rows use the soft yellow. A changed row
  (its latest audit entry is newer than the page's first load) takes the soft yellow fill, which fades once (Motion), and adds a
  second line under the action in 13.5 px: "Changed: buyer reply read as relocated, redirect to pickup point"; the mark stays until a reload. After an
  approval a "Show 25 replanned" outline chip sits beside the filters; when on, it is yellow and the table lists those orders
  only.
- **Audit drawer:** a Sheet from the right, 440 px (full width on a phone), paper: the order's note head (id, district, level
  chip, deliver-to with its sticker) and under it the full log as a list, one entry per decision step: the time in mono, the
  step's words (for a question, its first sentence in quotation marks, in the desk's locale), and at the right a chip naming who
  decided it in condensed capitals with a 1.5 px ink border: Model (classification only), Playbook <id> v<version>, Guard (pass
  or its reason), Human (<name>); the evidence (source, reading, threshold, time) in 13.5 px secondary ink under the words. A
  classified reply adds `ops.audit.model_read` ("Model read: relocated · PPS SK Parit Mahang · Kuala Selangor") and, when JKM has
  a record for that district, `ops.audit.jkm_check` ("JKM 13:10: 6 relief centres open there"); "that district" is the one the
  model named, or the order's district when the reply names none (the sample voice note names a centre, not a district).
- **Escalation item:** order ID, district, level chip (and COD); the buyer's words in italics inside quotation marks, no box;
  one meta line (playbook, reason, time); no buttons: deciding an escalation is a person's work outside v1, and the item shows
  what that person needs. The queue's section has the id
  `escalations`, the target of the lane's Decide button.
- **Paste a bulletin:** a textarea on paper with a 1.5 px ink border; each record found is a row under a floor rule (level chip,
  type and district); records that came from one sentence are listed together, one row each, and their quote (italic 13.5 px
  secondary ink inside quotation marks) and their confidence line ("Confidence 0.92, above 0.70, applied") are printed once
  under the group; when no playbook is enabled for the type, one chip `ops.bulletin.no_playbook` ("No playbook for this type") stands at the right of the list's label, not
  on every row; a needs-review record says "below 0.70, needs review" in `--destructive` with a small outline "Confirm" button;
  a record without a known district says "Needs review: no known district" and has no button. Buttons "Read bulletin" (outline)
  and "Write a playbook" (yellow).
- **Playbooks:** one row each: name, version in mono, where it came from; a Switch when enabled (yellow when on); a compiled
  playbook shows its test and acceptance counts with "View code" (outline) and "Approve" (yellow); "View pull request" appears
  only when a pull request exists (the 15:00 run).
- **Compile run:** under the playbooks, a till roll: a paper strip with a 2 px ink border, as wide as its column, that grows by
  one line per step: the elapsed time in mono 13.5 px (`+0:42`), the kind as a small condensed label 84 px wide
  (`ops.compile.kind.*`: Plan, File, Run, Tests, Guard, Team test, Registry, Branch, Enabled, Failed; the word alone, the
  numbers belong to the step's words), then the step's words, one line each except Codex's plan and summary ("Ran npm test (exit code 0)", "Tests 9/9 passed"; a Run step names the command and its exit
  code, never its output, which stays in `compile_events`: a practice build from scratch printed a 12-line test log with an
  absolute path on the stage; for one of the
  team's acceptance tests, its plain name: "Named districts: hold at hub, date by the rule"), with file names (printed from the repository
  root, never as an absolute path), commands and branch names in mono; a line that prints outside the window is scrolled into
  view, so the newest step is never below the fold; the running step ends in three dots that step through opacity. A failed
  step's label is in `--destructive`. Codex's plan and summary are quoted as Codex wrote them, after "Codex's plan" or "Codex's
  summary" (data, not interface text); Codex's other messages print no line (they stay in `compile_events`). When its tests have passed the roll carries the stamp `ops.stamp.tested` ("Tests 9/9",
  the Stamp component) in its bottom right corner; after approval the roll ends with the replanned counts at weight 700 and the
  stamp becomes `ops.stamp.approved` ("Approved"). The roll is at least 236 px tall and keeps 52 px of blank paper under its
  last line, so a stamp stands on blank paper and never on a line. When a live run fails or passes `compile_timeout_s`, the roll
  ends with an outline "Use the 15:00 run" button; the replayed run opens with "Replayed from the 15:00 run, PR #N".
- **View code:** a Sheet from the right, 640 px wide or as wide as the window when that is narrower (the stage's side column):
  the two generated files as tabs (playbook, test), mono 12.5 px with line numbers, read-only, and one line under the title:
  "Read-only. Enabled only after the team's acceptance tests pass."
- **Compiler view:** `/ops?only=compiler` renders the playbooks and the compile run in one column, each under its title, and
  nothing else of the desk. The presenter stage frames it beside the floor; framed (`embed=1`) it has no side margins, so its
  content fills the 540 px of the side column. In this view the playbooks never move: the roll is a window from under its title down to the bottom of the page (in the
  side column, to the bottom of the 616 px frame) with a scroll of its own that always shows the newest line, and its stamp
  stands in the window's bottom right corner on the 52 px of blank paper whatever is scrolled. A real run prints about thirty
  lines (27 Nov 2026: 35 steps), and this is what keeps "View code", "Approve", the newest line and the stamp on the screen
  together while the presenter presses Approve.
- **Bulletin sheet:** with `follow=bulletin` in the address the desk follows the latest bulletin instead of the latest order.
  Until a playbook enabled for the bulletin's type has replanned orders from its records, the sheet stands in the note's place;
  from then on the note of the newest of those orders stands there, with its parcel followed, so the stage sees the notice first
  and one parcel it changed afterwards. The sheet: in the note's place and at the note's size, a paper sheet with a 2 px ink
  border and the soft shadow, in two columns split by a 2 px ink rule, and no parcel carries a ring. Left: the small label
  `ops.bulletin.pasted` ("Pasted bulletin") and under it the bulletin's stored text as it was pasted, at 15 px, its line breaks
  kept and its blank lines left out, its first line at 19 px, weight 700, cut after six lines with an ellipsis. Right (364 px):
  the small label `ops.bulletin.records` and the records found, one row each as in Paste a bulletin (level chip, type, then
  district and state in secondary ink), with their confidence line once under them; at the right of the label the chip
  `ops.bulletin.no_playbook` (the small condensed capitals of a level chip, on paper with a 1.5 px ink border) while no playbook
  is enabled for the type and, once one is and has replanned nothing, its id and version in mono followed by
  `ops.bulletin.enabled` ("enabled"). The sheet has no stamp and no buttons. Without a stored bulletin it holds one line in
  faint ink, `ops.bulletin.none` ("No bulletin pasted yet").
- **Replay summary** (beat 9 of the stage): under the playbooks, the title `ops.replay` ("Last
  replay results") with `ops.replay.sim` beside it in 15 px secondary ink (the window, "over the desk's synthetic orders", and "a
  simulation: courier failure rates from config/sim.json" with the two rates), then ONE plot of the trade-off, because three
  separate cards let a reader see that holding everything fails no delivery without seeing that every parcel is late: failed
  delivery attempts up (`ops.replay.failed_attempts`), late orders across (`ops.replay.late`), both axes drawn as the floor's 5 px
  yellow tape from the origin, three light gridlines each way in the floor rule with their values in mono 14 px, and
  `ops.replay.better` ("fewer of both ↙") in condensed capitals near the origin. Each policy is one parcel box (36 × 30, the
  floor's cardboard) at its two numbers, labelled beside it with its name in condensed 800 at 24 px and `ops.replay.point` ("17
  failed · 64 late") at 17 px; Redah's name stands on the gate's vermilion head block (Redah itself, the fixed mark), the
  others in ink. Beside the plot, on the right, three paper boxes with a 2 px ink border: `ops.replay.avoided_vs` against
  deliver anyway and `ops.replay.fewer_late` against hold everything, each a number at 52 px over its words and
  `ops.replay.instead` ("17 instead of 58"), then `ops.replay.no_human_line`. A comparison that is not in Redah's favour prints
  as it is, with no colour, and the plot shows it. Every number comes from `/api/replay/latest` (T7); the numbers in the quoted
  examples are illustrative. The other metrics of `PRD.md` section 12 stand in a small table under the plot on the desk and are left out
  framed. An empty state in faint ink until a replay has run. It is the scroll target of `?panel=replay`, and framed at 1,492 ×
  624 px (`?panel=replay&embed=1`) it starts at the title and ends with the plot and the boxes inside the frame.
- **Seller page** (`/seller/[id]`, beat 8): a head row 58 px tall: `seller.label` as a small
  label over the seller id in mono 30 px, `seller.facts` (the counts in condensed 800 at 22 px, separated by the 3 px dot) and,
  at the right, the yellow main button `seller.pack`. Under it the evidence sheet: paper with a 2 px ink border and the soft
  shadow, an ink header row with paper condensed labels (`seller.order`, `seller.destination`, `seller.signal`, `seller.action`,
  `seller.buyer`, `seller.promise`), then one row per affected order at 19 px with a second line at 15 px in secondary ink, one line each (a hall reads it from eight
  metres):
  the order id in mono (the followed parcel's row carries the floor's followed box before the id, 36 × 30 with its vermilion ring:
  the only vermilion in the rows),
  the district with its level chip, the signal as read (source and reading time in mono, then the reading against its
  threshold; the station or the centres under it), what Redah did (the action, and the playbook with its version and the safety
  check under it), the buyer (the channel and time of the reply with the model's reading in quotation marks, or "Asked 15:30" over
  "no answer yet"), and the promise date (old struck through, then the new one at weight 700). Under the rows a 2 px ink rule,
  `seller.cited` and the signals the rows cite in three columns (source and reading time in mono, then the source's host and what
  it lists; a pasted bulletin is "kept verbatim"), one line of `seller.from_audit` in 13.5 px, and the stamp
  `ops.stamp.evidence` ("Evidence") in the sheet's bottom right corner. Framed at 1,492 × 624 px, four orders and the cited
  signals fit without scrolling; more rows scroll inside the sheet.
- **Buttons and inputs:** a button is 40 px tall, 15 px at weight 700, square; the main action of a panel is yellow with ink
  letters and no border, the rest are paper with a 1.5 px ink border; hover darkens the fill by one step, press scales to 0.97.
  Inputs, selects and the textarea are paper with a 1.5 px ink border. Keyboard focus is a 3 px vermilion outline 3 px away.
  Text selection is ink with yellow letters.

## Presenter stage (card P)

One screen of 1,536 × 864 on the floor colour; nothing scrolls. From the top:

- The tape, from the left stage edge at 20 px from the top, 104 px tall, its sentence at 84 px: the headline of the beat
  (`stage.beat.<id>.headline`), short and in plain words, with the phrase between `<b>` and `</b>` in vermilion ("Hold it. <b>Ask
  the buyer first.</b>", "Redirect to <b>the pickup point.</b>"). A headline may hold `{orders}` and `{districts}`, filled from
  what the framed desk reports (card P), so the first beat reads "Flood warning · 159 parcels at risk" and counts as the hours
  are replayed.
- The desk, framed without a border, from the left stage edge, 624 px tall from 132 px, showing the beat's desk address with
  `embed=1`. It is 900 px wide on a beat that shows phones or a side column and 1,492 px wide on a beat that shows neither, so a
  beat about the desk alone (the signals, the seller's pack, the replay) uses the whole stage. Framed, the desk has a 44 px left
  margin and no right margin, drops its header, its tape and its lead and starts with the floor. At 900 px the stage shows, in
  order, the hour chips, the line with the clock and the sources, the belt with the gate, the four lanes (268, 268, 160 and 175
  px wide, outer widths: neighbours share their 5 px tape, so the four span 856 px; 266 px tall; they never grow: every box is drawn at the largest of three sizes, 18 × 15, 14 × 12 or 10 × 8 px (set
  22 × 20, 17 × 15 and 12 × 10 px apart, which gives a lane 7, 9 or 14 rows above its count), at which each lane's boxes fit;
  they carry the short lane names `ops.lane.asked` "Ask the buyer", `ops.lane.held` "Hold at hub", `ops.lane.redirected` "Pickup
  point", `ops.lane.escalated` "Person decides", and they name no orders inside them) and then, 22 px under the lanes, the
  consignment note of the followed order with the followed parcel standing on it, without a title row, as wide as the four lanes
  (856 px) and exactly 184 px tall (it never grows: every cell keeps to its one line), straight, with its last five log lines;
  with `follow=bulletin` the bulletin sheet stands there instead. At 1,492 px the desk is its own wide layout: the lanes in
  their desk proportions, 236 px tall and never taller (the box size comes from `laneBoxSize` with the wide lanes' columns and
  5, 7 or 11 rows above the count: after a real reset the narrow Hold at hub lane holds about eighty boxes, and at the large
  size they covered its count), and under them the district list in two columns with its evidence, in the latest view as in an
  hour view; the wide frame draws no note (beat 2 brings it), so the list's last row ends inside the 624 px frame. A framed page hides its scrollbar and still scrolls.
- Phones stand at the right on the beats that name them, and only on those: 262 × 524 px each, 208 px from the top, 16 px apart,
  the first 52 px from the desk: an ink outline with a 40 px radius and an 8 px bezel, and inside it a status bar 33 px tall
  (the demo clock at 12.5 px semibold on the left, a pill-shaped island in the middle, signal and battery marks on the right)
  over the framed page (`/chat/...` or `/rider/...` with `embed=1`, laid out 320 px wide and scaled to the screen). Above each
  phone, left-aligned to it, the persona: the name at 18 px, weight 700, the role and the place beside it at 13 px in faint ink
  ("Rohani buyer, Kuala Selangor"; the name and the place are values in `config/stage.json`, written with the order ids, and the
  role word is locale text), and under them the status line for the beat at 15 px in secondary ink, one line, 34 characters at
  most, cut with an ellipsis. A phone is never shown locked, empty or dimmed: a beat that has nothing to say on a phone does not
  show it.
- A side column takes the phones' place on a beat that names one (`side`): a second frame without a border, 540 px wide, 952 px
  from the left and 140 px from the top, 616 px tall, showing its address with `embed=1`. The default stage uses it for the
  compiler (`/ops?only=compiler`) while the desk frame follows the bulletin (`/ops?follow=bulletin`), so the stage reads from
  the notice (bottom left) to the rule and its tests (right) and, after the approval, to the floor, where the replanned parcels
  drop into their lane with their vermilion edge and the note of the newest one takes the sheet's place.
- A phone named in the beat's `focus` carries a 5 px vermilion ring outside its outline, so everyone looks at the same place;
  the desk and the side column never carry a ring.
- The caption: one sentence the presenter can say aloud, at 22 px, weight 600, in ink, centred, 64 px from the bottom, with no
  box behind it.
- The bottom bar, 56 px, ink: the wordmark at 28 px; the story rail, seven steps joined by short 2 px lines, each a 9 px square
  with its label at 14 px (Signals, Decision, Buyer, Redirect, Person, New rule, Proof; `stage.rail.*`): the current step's
  square is yellow and its label paper at weight 600, earlier steps are `#d3cfc2`, later ones `#9b978a` with a `#4b4a44` square;
  then Reset, Play or Pause, and Next (40 px tall and square like every button; Play is the yellow one, with ink letters; Reset
  and Next stand on the ink bar with no fill, a 1.5 px paper border and paper letters, never a paper fill, which hides their
  letters); then the short data-mode labels (`stage.mode.replay`, "Replay · 17 Nov 2026", or `stage.mode.live`, "Live"; then
  "Synthetic orders"; then `stage.mode.rules_only`, "Rules only", when the fake model runs; each `title` holds the full sentence
  of the header) and the BM / EN toggle (two outlined cells, as in the header). The rail's labels drop to 13 px when the bar
  would overflow.

## Landing (card L)

The first page a judge opens from the repository link, and it is the same floor. Under the header the hero: the line
`landing.hero` on tape, as on the desk but at 84 px (34 px on a phone), broken into two strips where the locale string has a
line break, each strip starting at the left edge of the page, outside the page's side margins, exactly as the tape does on
`/ops`, the second strip shorter and set 20 px under the first, with the phrase between `<b>` and `</b>` in vermilion; nothing
sits above the line (no eyebrow, kicker or tag). Under the strips the sentence `landing.sub` at 20 px in secondary ink, the
data-mode label, and the two buttons ("Open the stage" is the yellow one); beside them at 1024 px and wider (470 px at the
right, and under them on narrower screens) the proof, on the first screen: two numbers from the latest replay side by side
between floor rules, at 64 px in condensed 800 with a 15 px label under each (failed delivery attempts avoided, with the number
of attempts that fail when everything is delivered anyway in its label, "of 58 failed delivery attempts avoided"; the share of
affected orders resolved without a person), and one line at 13.5 px in faint ink under them saying that they are a simulation of
the recorded window. Then, across the page, the desk's own floor: the belt with its gate and its exit housing and the four lanes
with their boxes and counts, drawn from the same data and the same components as `/ops`, under the small title `landing.live`
("Straight from the desk": the word "live" beside a label that says "Replay" read as a contradiction); each lane links to the
desk. No stock art and no illustration: the running product is the picture. Under the floor two columns: on the left, under the
title `landing.how` ("How one parcel is decided"), the five steps as a list in the till roll's grammar, each a condensed label
112 px wide (Signals, Playbook, Guard, Buyer, Audit) and one sentence at 16 px, rows split by floor rules; on the right a short
till roll of the latest compile run, its stamp inside the roll's paper in the bottom right corner. The page never uses numbered
step cards, a grid of icon tiles or a card inside a card.

## Motion (only to show a change)

Motion tells the judge that something just changed; nothing moves for decoration. The belt is the one thing that always moves,
slowly, because a hub that stands still looks broken.

- A box whose order changes lane between two readings travels from its old place to its new one over 900 ms (measure both
  places, then animate `transform` only; the followed parcel takes 1.3 s). A box that is new drops in from the belt's edge over
  900 ms, each one 9 ms after the one before. The boxes left behind close the gap without animation.
- A count that changes between two readings (the numbers on the tape, a lane's count, the exit housing, a district's count, a
  landing count) counts from the old value to the new one over 900 ms, easing out; the first render shows the value at once.
  When the followed parcel changes lane while the page is open, or an approval moves orders into a lane, the count of the lane
  they arrive in turns vermilion and stays so until the next reload; on a first load every count is ink.
- The tape: when its words change, the strip feeds in from the left over 700 ms (`translateX(-101%)` to 0, easing out); when
  only a number changes, the number counts and the strip stays.
- The stamp lands once: from 1.9 times its size to 1 over 320 ms with a small overshoot. A log line that is new prints from
  the left over 700 ms (`clip-path: inset` in steps).
- A row whose status changes (`ops.table.changed`): its background fades from the soft yellow to the normal row over 1.2 s,
  once; the word "Changed" stays, the tint does not.
- Compile run: each new line prints like a log line. Approve: a `sonner` toast with `ops.compile.replanned` ("N orders replanned, M new promise dates"), its
  numbers counting, and the boxes of the replanned orders travel to their new lanes.
- Replay Play: the floor, the district list, the map and the table step one hour every `play_step_seconds`, the selected hour
  chip yellow.
- Stage: when the beat changes, the caption and the status lines cross-fade over 200 ms and the ring moves to its new phone; the
  phones and the side column slide in from the right over 700 ms on the first beat that shows them, and leave the same way.

Rules: easing is `cubic-bezier(.16, 1, .3, 1)`; `prefers-reduced-motion: reduce` turns every animation off, the belt included,
and keeps the words and marks; animate only `transform`, `opacity` and `clip-path` (an animated `filter: blur()` or
`backdrop-filter` crashes Safari on iPhone); use the `tw-animate-css` classes that `shadcn init` installs, plain CSS
transitions, or the Web Animations API; no new package.

## Never

Grey panels with thin borders and a blue accent (the generic operations dashboard); KPI hero cards (the lanes are the one row of
large counts on the desk, and each count stands on its boxes); cards inside cards; rounded paper; a coloured bar down one side
of a row; an icon beside a word, icon tiles, emoji or text glyphs as icons; gradients, glass or glow; an eyebrow above a
heading; numbered step cards; decorative animation; vermilion on anything but the followed parcel and what happened to it; a
level shown by colour alone; white text on vermilion; text under 12 px; a dimmed, locked or empty device on the stage; a line
drawn from a box to its note; a number on the map that is not an order count; a system font where Barlow should be.

## Layout sketches

`/ops` at 1,440 px, first screen:

```text
[REDAH]  (Ops desk) Seller  Buyer chat              Replay · official signals of 17 Nov 2026, 15:30   Synthetic orders  [BM|EN]
---------------------------------------------------------------------------------------------------------------------------
|  FLOOD WARNINGS IN 8 DISTRICTS PUT 159 ORDERS AT RISK.  >        <- tape, 61 px, from the page edge, torn right end
A flood warning does not mean every street is flooded. Redah asks each buyer first, then holds, redirects or ...  <- lead
17 Nov · orders at risk, by hour  [11:14 25|12:14 25|13:14 90|14:14 90|15:14 159|(Latest 15:30 159)] [>]
              [ REDAH ]    15:30  Tue 17 Nov 2026 · 3 official sources, read every 15 minutes
=[box]========[JPS|JKM|MET]=====[box]==========[box]============[box]=========[ 941 OTHER ORDERS CONTINUE AS PLANNED ]
| [][][][][][][][][][][][][][][][][][][] | [][][][][][][][][][] | [][][][][][][][][][][][] | [][]                        |
| [][][][][][][][][][][][][][][][][][][] | [][][][][][][][][][] | (#)                      | RDH-30915 Kuala Selangor:   |
| [][][][][][][][][][][][][][][][][][][] | [][][][][][][][][][] | RDH-30871 latest, to     |   second unclear reply      |
| [][][][][][][][][][][][][][][][]       | [][][][][][][][]     |   the pickup point       | RDH-31402 Klang: asks for a |
| 96                                     | 48                   | 13                       | 2    refund                 |
| BUYERS ASKED, AWAITING REPLY           | HELD AT THE HUB      | REDIRECTED               | NEED YOUR DECISION          |
+----------------------------------------+----------------------+--------------------------+-----------------------------+
DISRUPTED DISTRICTS · 17 NOV, LATEST 15:30                      LATEST ORDER REDAH HANDLED                    Open audit
Klang, Selangor          [DANGER]  |||||||||||||||||||||||  69  +----------------------+------------------------------+
Kuala Selangor, Selangor [WARNING] ||||||                   18  | ORDER      | DISTRICT | WHAT HAPPENED TO THIS PARCEL |
Larut, Matang dan Selama [WARNING] ||||||                   18  | RDH-30871  | Kuala S. | 13:10 JKM: 6 relief centres  |
Sibu, Sarawak            [WARNING] |||||                    15  +----------------------+ 15:30 Held at hub. Buyer ... |
Manjung, Perak           [WARNING] |||||                    15  | DELIVER TO           |       Buyer (voice): moved   |
Kerian, Perak            [DANGER]  |||                      10  | ~Rohani · Jalan B.~  |       Playbook flood v1: ... |
Hilir Perak, Perak       [WARNING] |||                       8  | [Redah pickup point] |       Safety check passed    |
Kampar, Perak            [WARNING] ||                        6  | ||| || ||| | || |||  |               [ REDIRECTED ] |
```

`/stage` at 1,536 × 864 on a beat with phones (nothing scrolls); `(#)` is the followed parcel, standing between its lane and its
note:

```text
|  REDIRECT TO THE PICKUP POINT.  >                          <- tape, 84 px, the beat's headline, one phrase in vermilion
17 Nov · orders at risk, by hour [11:14|12:14|13:14|14:14|15:14|(Latest 15:30)] [>]  Rohani buyer, Kuala S.   Hafiz rider
          [ REDAH ]   15:30  Tue 17 Nov 2026 · 3 official sources ...                Collects it when the ..   New drop: ..
=[box]====[JPS|JKM|MET]====[box]=====[ 941 OTHER ORDERS ... ]                        .------------------.  .==================.
| [][][][][][][][] | [][][][] | [][][]    | [][]           |                         | 15:30  (==) .ill |  | 15:30  (==) .ill |
| [][][][][][][][] | [][][][] | [][][]    |                |                         |                  |  |                  |
| 79               | 79       | 1         | 0              |                         |  /chat/...       |  |  /rider/...      |
| ASK THE BUYER    | HOLD AT  | PICKUP    | PERSON DECIDES |                         |  embed           |  |  embed           |
+------------------+----------+-(#)-------+----------------+                         |                  |  |   5 px vermilion |
+----------------------+------------------------------------+                        |                  |  |   ring: watch    |
| ORDER RDH-30871      | WHAT HAPPENED TO THIS PARCEL       |                        |                  |  |   this one       |
| DELIVER TO ~address~ | 13:10 JKM: 6 relief centres ...    |                        '------------------'  '=================='
| [Redah pickup point] | 15:30 Playbook flood v1: redirect  |
| ||| || ||| | || |||  |                     [ REDIRECTED ] |
+----------------------+------------------------------------+
            The playbook sends it to the pickup point, never into a relief centre.          <- caption, 22 px
[REDAH] (#)Signals -- (#)Decision -- (#)Buyer -- (*)Redirect -- ( )Person -- ( )New rule -- ( )Proof [Reset][Play][Next]
```

On a beat without phones the desk takes the whole width (the first beat: the lanes across the stage and, under them, the
district list in two columns with its evidence). On the compiler beats the right column is the compiler view (the playbooks and
the compile roll with its stamp) and the bulletin sheet stands under the lanes in the note's place.