import type { DeskOrder } from "../../src/desk/board";
import { clockTime, fill, type Translate } from "../../src/desk/format";
import { messageText } from "../../src/desk/thread";
import { ReplyForm } from "./reply-form";
import { Refresh } from "./runtime";

export function Chat({ row, t }: { row?: DeskOrder; t: Translate }) {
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
          <ol className="chat-thread" aria-live="polite">
            {row.messages.map((message) => (
              <li key={message.id} data-direction={message.direction}>
                <p>{messageText(message)}</p>
                <time className="font-mono">{clockTime(message.at)}</time>
              </li>
            ))}
          </ol>
          {!row.messages.length && <p>{t("state.empty")}</p>}
          {row.order.status === "escalated" && <p>{t("chat.escalated")}</p>}
          <ReplyForm id={row.order.id} />
        </>
      )}
    </main>
  );
}
