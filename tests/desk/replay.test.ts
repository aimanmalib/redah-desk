import { jsx } from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Replay } from "../../components/desk/replay";
import { LocaleProvider } from "../../components/locale-provider";
import { getDictionary, type Locale } from "../../src/lib/i18n";
import type { ReplaySummary } from "../../src/lib/types";

const summary = {
  failed_attempts: 115,
  avoided_vs_deliver_anyway: 48,
  avoided_vs_hold_all: -47,
  resolved_without_human_share: 0.98,
  escalations: 30,
  messages_sent: 110,
  replies_handled: 44,
  late_orders: 0,
  avg_days_late: 0,
  model_calls: 44,
  cost_per_10k_orders: 0,
  touched_share: 0.674,
  coverage: null,
};

const rows: ReplaySummary[] = [
  { ...summary, policy: "agent", held_at_end: 0 },
  { ...summary, policy: "hold_all", held_at_end: 665, failed_attempts: 68 },
  {
    ...summary,
    policy: "deliver_anyway",
    held_at_end: 0,
    failed_attempts: 163,
  },
];

function render(locale: Locale, results = rows) {
  return renderToStaticMarkup(
    jsx(LocaleProvider, {
      locale,
      dictionary: getDictionary(locale),
      children: jsx(Replay, { rows: results, framed: true }),
    }),
  );
}

describe("replay comparison", () => {
  it("uses parcels held at close when every policy has zero late orders", () => {
    const html = render("en");
    expect(html).toContain("Parcels still held when the window closes");
    expect(html).toContain(
      "665</strong> fewer parcels left waiting than Hold everything",
    );
    expect(html).toContain("0 instead of 665");
    expect(html).toContain("68 failed · 665 held");
    const parcelX = (policy: string) =>
      Number(
        html.match(
          new RegExp(`replay-${policy}" transform="translate\\(([^,]+),`),
        )?.[1],
      );
    expect(parcelX("hold_all")).toBeGreaterThan(parcelX("agent"));
    expect(parcelX("agent")).toBe(parcelX("deliver_anyway"));
  });

  it("localizes the held comparison in Malay", () => {
    const html = render("ms");
    expect(html).toContain("Bungkusan masih ditahan bila tetingkap tamat");
    expect(html.replace(/<[^>]+>/g, "")).toContain(
      "Kurang 665 bungkusan tertahan berbanding Tahan semua",
    );
    expect(html).toContain("0, bukan 665");
  });

  it("uses late orders as soon as any policy has late orders", () => {
    const html = render(
      "en",
      rows.map((row) =>
        row.policy === "hold_all" ? { ...row, late_orders: 2 } : row,
      ),
    );
    expect(html).toContain("Late orders");
    expect(html).toContain("2</strong> fewer late orders than Hold everything");
    expect(html).toContain("0 instead of 2");
  });

  it("keeps legacy summaries without held counts readable", () => {
    const html = render(
      "en",
      rows.map((row) => ({ ...row, held_at_end: undefined })),
    );
    expect(html).toContain("Late orders");
    expect(html).not.toContain("NaN");
  });
});
