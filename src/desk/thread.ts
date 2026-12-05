import templates from "../../config/templates.json";
import type { Message } from "../lib/types";
import { deskDate, fill } from "./format";

export function messageText(message: Message) {
  if (message.text || message.transcript)
    return message.text ?? message.transcript ?? "";
  const key = message.template_id;
  if (!key || !Object.hasOwn(templates, key)) return "";
  const values = { ...message.template_vars };
  if (values.promise_date)
    values.promise_date = deskDate(values.promise_date, message.locale, true);
  return fill(templates[key as keyof typeof templates][message.locale], values);
}
