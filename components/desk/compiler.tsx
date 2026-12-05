"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import config from "../../config/compiler.json";
import type { DeskSnapshot } from "../../src/desk/_fixtures";
import { opsLink, type DeskQuery } from "../../src/desk/board";
import { fill } from "../../src/desk/format";
import { useLocale } from "../locale-provider";
import { Sheet } from "../floor/sheet";
import { Stamp } from "../floor/stamp";
import { Button } from "../ui/button";
import {
  Sheet as Drawer,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "../ui/sheet";
import { Panel } from "./shared";

type Compile = NonNullable<DeskSnapshot["compile"]>;

export function Compiler({
  playbooks,
  initial,
  query,
}: {
  playbooks: DeskSnapshot["playbooks"];
  initial: DeskSnapshot["compile"];
  query: DeskQuery;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [polled, setPolled] = useState<Compile | null>(null);
  const snapshot =
    polled && polled.events.length >= (initial?.events.length ?? 0)
      ? polled
      : initial;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [code, setCode] = useState<{ path: string; content: string }[] | null>(
    null,
  );
  const events = useRef<HTMLOListElement>(null);
  const runId = snapshot?.run.id ?? query.run;
  const run = snapshot?.run;
  const running = runId && (!run || run.status === "running");
  useEffect(() => {
    if (!running || !runId) return;
    const controller = new AbortController();
    const update = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch(
          `/api/compile/${encodeURIComponent(runId)}/events`,
          { signal: controller.signal },
        );
        if (response.ok) setPolled((await response.json()) as Compile);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    };
    void update();
    const interval = window.setInterval(() => void update(), 2000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [running, runId]);

  useEffect(() => {
    if (events.current) events.current.scrollTop = events.current.scrollHeight;
  }, [snapshot]);

  async function request(path: string, method: string, body?: unknown) {
    setPending(true);
    setError(false);
    try {
      const response = await fetch(path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error();
      const result = (await response.json()) as {
        files?: typeof code;
        runId?: string;
      };
      if (result.files) setCode(result.files);
      if (result.runId && path === "/api/compile/replay")
        router.replace(opsLink(query, { run: result.runId }), {
          scroll: false,
        });
      else if (method !== "GET") router.refresh();
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  const tested =
    run && run.tests_total !== null && run.tests_total === run.tests_passed;
  const approved = Boolean(
    run &&
    snapshot?.events.some(
      ({ kind, status }) => kind === "replan" && status === "passed",
    ),
  );
  const rehearsed = snapshot?.events.some(
    ({ kind, status }) => kind === "replay" && status === "passed",
  );
  const timedOut =
    run && (run.elapsed_ms ?? 0) >= config.compile_timeout_s * 1000;
  return (
    <div className="desk-compiler [.compiler-only[data-framed=true]_&]:grid [.compiler-only[data-framed=true]_&]:h-dvh [.compiler-only[data-framed=true]_&]:grid-rows-[auto_minmax(0,1fr)]">
      <Panel id="playbooks" title={t("ops.playbooks")}>
        {!playbooks.length && <p>{t("state.empty")}</p>}
        <ul className="desk-ruled">
          {playbooks.map((entry) => (
            <li key={`${entry.id}/${entry.version}`}>
              <b>
                {entry.id} v{entry.version}
              </b>
              <Button
                disabled={pending}
                variant="outline"
                onClick={() =>
                  void request(
                    `/api/playbooks/${encodeURIComponent(entry.id)}`,
                    "PATCH",
                    { enabled: !entry.enabled },
                  )
                }
              >
                {t(
                  entry.enabled
                    ? "ops.playbooks.disable"
                    : "ops.playbooks.enable",
                )}
              </Button>
            </li>
          ))}
        </ul>
      </Panel>
      <Sheet
        title={t("ops.compile.title")}
        className="compile-roll [.compiler-only[data-framed=true]_&]:min-h-0"
      >
        <ol
          className="compile-events [.compiler-only[data-framed=true]_&]:max-h-none [.compiler-only[data-framed=true]_&]:flex-1"
          ref={events}
        >
          {snapshot?.events.length ? (
            snapshot.events.map((event) => (
              <li key={event.sequence}>
                <span className="font-mono text-sm whitespace-nowrap">
                  {(event.elapsed_ms / 1000).toFixed(1)} s
                </span>
                <b>{t(kindKey(event.kind))}</b>
                <span>
                  {event.kind === "replay" && event.status === "passed"
                    ? fill(t("ops.compile.replayed"), {
                        pr: event.text.match(/#(\d+)$/)?.[1] ?? "",
                      })
                    : event.kind === "learned"
                      ? learnedLine(t("ops.compile.learned"), event.text)
                      : event.text}
                </span>
              </li>
            ))
          ) : (
            <li className="compile-empty">
              {t(running ? "ops.compile.running" : "ops.compile.empty")}
            </li>
          )}
        </ol>
        <div className="compile-controls shrink-0">
          {runId &&
            (tested || rehearsed) &&
            !approved &&
            run?.status === "green" && (
              <Button
                disabled={pending}
                onClick={() =>
                  void request("/api/playbooks/approve", "POST", { runId })
                }
              >
                {t("ops.playbooks.approve")}
              </Button>
            )}
          {runId && run?.status === "green" && (
            <Button
              disabled={pending}
              variant="outline"
              onClick={() =>
                void request(
                  `/api/compile/${encodeURIComponent(runId)}/code`,
                  "GET",
                )
              }
            >
              {t("ops.compile.view_code")}
            </Button>
          )}
          {run && (run.status === "failed" || timedOut) && (
            <Button
              variant="outline"
              disabled={pending || !config.rehearsal}
              onClick={() => void request("/api/compile/replay", "POST")}
            >
              {t("ops.compile.use_rehearsal")}
            </Button>
          )}
          {approved && run && (
            <>
              <p>
                {fill(t("ops.compile.replanned"), {
                  orders: run.replanned_count,
                  dates: run.promise_moved_count,
                })}
              </p>
              <Stamp>{t("ops.stamp.approved")}</Stamp>
            </>
          )}
          {tested && !approved && (
            <Stamp>
              {fill(t("ops.stamp.tested"), {
                passed: run.tests_passed ?? 0,
                total: run.tests_total ?? 0,
              })}
            </Stamp>
          )}
        </div>
        {error && <p role="alert">{t("state.error")}</p>}
      </Sheet>
      <Drawer
        open={Boolean(code)}
        onOpenChange={(open) => {
          if (!open) setCode(null);
        }}
      >
        <SheetContent
          className="max-w-full overflow-y-auto bg-paper p-6"
          showCloseButton={false}
        >
          <SheetTitle>{t("ops.compile.code_title")}</SheetTitle>
          <SheetDescription>{t("ops.compile.code_readonly")}</SheetDescription>
          <Button variant="outline" onClick={() => setCode(null)}>
            {t("desk.close")}
          </Button>
          {code?.map((file) => (
            <section key={file.path}>
              <h3>{file.path}</h3>
              <pre className="overflow-auto">
                <code>{file.content}</code>
              </pre>
            </section>
          ))}
        </SheetContent>
      </Drawer>
    </div>
  );
}

function learnedLine(template: string, text: string) {
  const counts = JSON.parse(text) as { before: number; after: number };
  return template.split(/(\{before\}|\{after\})/).map((part) => {
    if (part === "{before}") return <strong key={part}>{counts.before}</strong>;
    if (part === "{after}") return <strong key={part}>{counts.after}</strong>;
    return part;
  });
}

function kindKey(kind: string) {
  const names: Record<string, string> = {
    todo_list: "plan",
    command_execution: "run",
    file_change: "file",
    agent_message: "summary",
    file_guard: "guard",
    acceptance: "accept",
    enable: "enabled",
    learned: "learned",
    replan: "enabled",
    replay: "run",
    branch: "branch",
    registry: "registry",
    tests: "tests",
    error: "failed",
    "turn.failed": "failed",
  };
  return `ops.compile.kind.${names[kind] ?? "run"}`;
}
