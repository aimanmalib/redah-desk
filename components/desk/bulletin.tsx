"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import compiler from "../../config/compiler.json";
import thresholds from "../../config/thresholds.json";
import type { DeskSnapshot } from "../../src/desk/_fixtures";
import { opsLink, type DeskQuery } from "../../src/desk/board";
import { fill } from "../../src/desk/format";
import type { DisruptionRecord } from "../../src/lib/types";
import { useLocale } from "../locale-provider";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { LevelChip, Panel } from "./shared";

export function BulletinForm({
  query,
  playbooks,
  initial,
}: {
  query: DeskQuery;
  playbooks: DeskSnapshot["playbooks"];
  initial: DeskSnapshot["bulletin"];
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [bulletin, setBulletin] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = String(
      new FormData(event.currentTarget).get("text") ?? "",
    ).trim();
    if (!text || pending) return;
    setPending(true);
    setError(false);
    try {
      const response = await fetch("/api/bulletin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!response.ok) throw new Error();
      setBulletin((await response.json()) as DeskSnapshot["bulletin"]);
      router.refresh();
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <Panel id="bulletin" title={t("ops.bulletin")}>
      <form onSubmit={submit}>
        <label className="block">
          {t("ops.bulletin.input")}
          <Textarea name="text" rows={5} disabled={pending} required />
        </label>
        <Button disabled={pending} type="submit">
          {t("ops.bulletin.run")}
        </Button>
      </form>
      {error && <p role="alert">{t("state.error")}</p>}
      {bulletin && (
        <>
          <h3>{t("ops.bulletin.records")}</h3>
          {bulletin.recorded && <p>{t("ops.bulletin.recorded")}</p>}
          <ul className="desk-ruled">
            {bulletin.records.map((record) => (
              <BulletinRow
                key={record.id}
                record={record}
                bulletin={bulletin.text}
                enabled={playbooks.some(
                  (entry) =>
                    entry.enabled &&
                    entry.id === record.type.replaceAll("_", "-"),
                )}
                query={query}
              />
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

function BulletinRow({
  record,
  bulletin,
  enabled,
  query,
}: {
  record: DisruptionRecord;
  bulletin: string;
  enabled: boolean;
  query: DeskQuery;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(record.status === "active");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [intent, setIntent] = useState(
    compiler.policy_intents[
      record.type as keyof typeof compiler.policy_intents
    ] ?? "",
  );

  async function submit(endpoint: "confirm" | "compile") {
    setPending(true);
    setError(false);
    try {
      const response = await fetch(
        endpoint === "confirm" ? "/api/bulletin/confirm" : "/api/compile",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            endpoint === "confirm"
              ? { id: record.id }
              : { record, intent, bulletin },
          ),
        },
      );
      if (!response.ok) throw new Error();
      if (endpoint === "confirm") {
        setConfirmed(true);
        router.refresh();
      } else {
        const { runId } = (await response.json()) as { runId: string };
        router.replace(opsLink(query, { run: runId }), { scroll: false });
      }
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  const review = !confirmed || !record.district;
  return (
    <li>
      <strong>{record.district ?? t("ops.bulletin.no_district")}</strong>{" "}
      <LevelChip level={record.level} t={t} />
      <blockquote>{record.quote}</blockquote>
      <p>
        {confirmed && record.confidence < thresholds.bulletin_min_confidence
          ? t("ops.bulletin.confirmed")
          : fill(
              t(
                review
                  ? "ops.bulletin.confidence_review"
                  : "ops.bulletin.confidence_applied",
              ),
              {
                confidence: record.confidence.toFixed(2),
                min: thresholds.bulletin_min_confidence.toFixed(2),
              },
            )}
      </p>
      {review && record.district && (
        <Button disabled={pending} onClick={() => void submit("confirm")}>
          {t("ops.bulletin.confirm")}
        </Button>
      )}
      {!enabled && (
        <>
          <p>{t("ops.bulletin.no_playbook")}</p>
          <label className="block">
            {t("ops.bulletin.intent")}
            <Textarea
              value={intent}
              onChange={(event) => setIntent(event.target.value)}
            />
          </label>
          <Button
            disabled={pending || review}
            onClick={() => void submit("compile")}
          >
            {t("ops.bulletin.write_playbook")}
          </Button>
        </>
      )}
      {error && <p role="alert">{t("state.error")}</p>}
    </li>
  );
}
