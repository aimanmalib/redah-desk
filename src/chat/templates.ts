import templates from "../../config/templates.json";
import { deskDate, fill } from "../desk/format";
import type { Locale } from "../lib/i18n";
import type { Order } from "../lib/types";

export function templateFields(order: Order): Record<string, string> {
  return {
    buyer_name: order.buyer_name,
    order_id: order.id,
    items: order.items_summary,
    district: order.address.district,
    address_line: order.address.line,
    promise_date: order.promise_date,
  };
}

export function renderStoredTemplate(
  id: string,
  locale: Locale,
  fields: Record<string, string>,
): string {
  if (!Object.hasOwn(templates, id)) return "";
  const template = templates[id as keyof typeof templates][locale];
  const values = { ...fields };
  if (values.promise_date) {
    values.promise_date = deskDate(values.promise_date, locale, true);
  }
  return fill(template, values);
}

export function renderTemplate(
  id: keyof typeof templates,
  order: Order,
  fields: Record<string, string> = {},
): string {
  return renderStoredTemplate(id, order.buyer_lang, {
    ...templateFields(order),
    ...fields,
  });
}
