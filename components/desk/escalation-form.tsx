"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useLocale } from "../locale-provider";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";

export function EscalationForm({ id }: { id: string }) {
  const { t } = useLocale();
  const router = useRouter();
  const [state, setState] = useState<
    "ready" | "sending" | "resolved" | "error"
  >("ready");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const button = (event.nativeEvent as SubmitEvent).submitter;
    const resolution =
      button instanceof HTMLButtonElement ? button.value : "note";
    setState("sending");
    try {
      const response = await fetch(
        `/api/escalations/${encodeURIComponent(id)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ note: form.get("note"), resolution }),
        },
      );
      if (!response.ok) throw new Error();
      setState("resolved");
      router.refresh();
    } catch {
      setState("error");
    }
  }

  if (state === "resolved")
    return <p role="status">{t("ops.queue.resolved")}</p>;
  return (
    <details>
      <summary>{t("ops.queue.resolve")}</summary>
      <form onSubmit={submit}>
        <label className="block">
          {t("ops.queue.note")}
          <Textarea name="note" required disabled={state === "sending"} />
        </label>
        <div className="flex flex-wrap gap-2">
          {["note", "refund", "cancel", "compensate"].map((resolution) => (
            <Button
              key={resolution}
              disabled={state === "sending"}
              variant="outline"
              type="submit"
              value={resolution}
            >
              {t(`ops.queue.${resolution}`)}
            </Button>
          ))}
        </div>
        {state === "error" && <p role="alert">{t("state.error")}</p>}
      </form>
    </details>
  );
}
