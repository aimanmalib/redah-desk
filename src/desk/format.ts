import type { Locale } from "../lib/i18n";
import type { DisruptionEvidence, Level } from "../lib/types";

export type Translate = (key: string) => string;

export function fill(
  template: string,
  values: Record<string, string | number>,
) {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    String(values[key] ?? placeholder),
  );
}

export function clockTime(at: string) {
  return new Intl.DateTimeFormat("en-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(at));
}

export function deskDate(at: string, locale: Locale, full = false) {
  return new Intl.DateTimeFormat(locale === "ms" ? "ms-MY" : "en-GB", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "numeric",
    month: "short",
    ...(full ? { year: "numeric", weekday: "short" } : {}),
  }).format(new Date(at));
}

export function evidenceText(
  evidence: DisruptionEvidence,
  level: Level,
  t: Translate,
) {
  if (evidence.source === "jps") {
    return fill(t("ops.note.log.signal.jps"), {
      station: evidence.station ?? "",
      value: evidence.value ?? "",
      level: t(`level.${level}`).toLowerCase(),
    });
  }
  if (evidence.source === "jkm") {
    return fill(t("ops.note.log.signal.jkm"), { count: evidence.centres ?? 0 });
  }
  return evidence.title ?? t(`type.${evidence.type ?? "other"}`);
}

export function reasonText(reason: string, t: Translate) {
  for (const key of [`ops.guard.${reason}`, `intent.${reason}`]) {
    const label = t(key);
    if (label !== key) return label;
  }
  return t("ops.queue.human");
}

export function malaysiaTimestamp(at: string) {
  const fields = Object.fromEntries(
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Kuala_Lumpur",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
      timeZoneName: "longOffset",
    })
      .formatToParts(new Date(at))
      .map(({ type, value }) => [type, value]),
  );
  return `${fields.year}-${fields.month}-${fields.day}T${fields.hour}:${fields.minute}:${fields.second}${fields.timeZoneName.slice(3)}`;
}
