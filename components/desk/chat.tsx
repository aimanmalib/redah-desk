import type { ReactNode } from "react";
import { VoiceBubble } from "../chat/voice-bubble";
import type { DeskOrder } from "../../src/desk/board";
import { clockTime, fill, type Translate } from "../../src/desk/format";
import { messageText } from "../../src/desk/thread";
import { ReplyForm } from "./reply-form";
import { Refresh } from "./runtime";

export function Chat({
  row,
  t,
  voice,
}: {
  row?: DeskOrder;
  t: Translate;
  voice?: ReactNode;
}) {
  return (
    <main className="chat-page">
      <Refresh />
      <h1>{t("chat.title")}</h1>
      {!row ? (
        <p>{t("state.empty")}</p>
      ) : (
        <>
          <p className="font-mono">
            {fill(t("chat.order"), { id: row.order.id })}
          </p>
          <ol
            className="chat-thread"
            aria-live="polite"
            style={{
              gridTemplateColumns: "minmax(0, 1fr)",
              padding: 0,
              listStyle: "none",
            }}
          >
            {row.messages.map((message) => (
              <li key={message.id} data-direction={message.direction}>
                {message.kind === "voice" ? (
                  <VoiceBubble
                    orderId={row.order.id}
                    messageId={message.id}
                    transcript={message.transcript}
                  />
                ) : (
                  <p>{messageText(message)}</p>
                )}
                <time className="font-mono">{clockTime(message.at)}</time>
              </li>
            ))}
          </ol>
          {!row.messages.length && <p>{t("state.empty")}</p>}
          {row.order.status === "escalated" && <p>{t("chat.escalated")}</p>}
          <div
            style={
              voice
                ? {
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 1fr) auto",
                    gap: 8,
                    alignItems: "start",
                  }
                : undefined
            }
          >
            <ReplyForm id={row.order.id} />
            {voice}
          </div>
        </>
      )}
    </main>
  );
}
