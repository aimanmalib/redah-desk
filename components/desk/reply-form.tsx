"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "../locale-provider";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";

export function ReplyForm({ id }: { id: string }) {
  const { t } = useLocale();
  const router = useRouter();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const sent = value;
    if (!sent.trim()) {
      setError("chat.empty_reply");
      return;
    }
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/chat/${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: sent.trim() }),
      });
      if (!response.ok) throw new Error();
      setValue((current) => (current === sent ? "" : current));
      router.refresh();
    } catch {
      setError("state.error");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <form className="chat-reply" noValidate onSubmit={submit}>
      <Textarea
        disabled={pending}
        aria-label={t("chat.placeholder")}
        placeholder={t("chat.placeholder")}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <Button type="submit" disabled={pending}>
        {t(pending ? "chat.sending" : "chat.reply")}
      </Button>
      {error && (
        <p role="alert" className="text-destructive">
          {t(error)}
        </p>
      )}
    </form>
  );
}
