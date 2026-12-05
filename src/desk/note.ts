import points from "../../config/pickup-points.json";
import type { NoteData, NoteLine } from "../../components/floor/note";
import type { DeskOrder } from "./board";
import {
  clockTime,
  evidenceText,
  fill,
  reasonText,
  type Translate,
} from "./format";

export function noteData(row: DeskOrder, t: Translate): NoteData | undefined {
  const { order, records, proposal, messages } = row;
  if (!proposal) return;
  const lines: NoteLine[] = records.flatMap(({ id, evidence, level }) =>
    evidence
      ? [
          {
            key: id,
            time: clockTime(evidence.reading_at),
            text: evidenceText(evidence, level, t),
          },
        ]
      : [],
  );
  const question = messages.find(
    ({ template_id }) => template_id === "ask_still_here",
  );
  if (question)
    lines.push({
      key: question.id,
      time: clockTime(question.at),
      text: fill(t("ops.note.log.asked"), {
        language: t(`lang.${question.locale}`),
      }),
    });
  for (const reply of messages.filter(
    ({ direction, intent }) => direction === "in" && intent,
  )) {
    const reading = fill(t(`ops.note.reading.${reply.intent}`), {
      place: reply.place ?? order.address.district,
    });
    lines.push({
      key: reply.id,
      time: clockTime(reply.at),
      text: fill(t("ops.note.log.reply"), {
        channel: t(`ops.note.channel.${reply.kind}`),
        reading: `${reply.transcript ?? reply.text ?? ""} · ${reading}`,
      }),
    });
  }
  const time = clockTime(row.at);
  lines.push({
    key: "playbook",
    time,
    text: fill(t("ops.note.log.playbook"), {
      id: proposal.playbook_id,
      version: proposal.playbook_version,
      action: t(`action.${row.action}`),
    }),
  });
  lines.push({
    key: "guard",
    time,
    text: row.guardReason
      ? fill(t("ops.note.log.guard_fail"), {
          reason: reasonText(row.guardReason, t),
        })
      : t("ops.note.log.guard_pass"),
  });
  const pickup = points.points.find(({ district, id }) =>
    proposal.pickup_point_id
      ? id === proposal.pickup_point_id
      : district === order.address.district,
  );
  return {
    id: order.id,
    district: order.address.district,
    address: `${order.buyer_name} · ${order.address.line}`,
    destination:
      row.action === "redirect_pickup_point"
        ? pickup
          ? `${t("ops.lane.redirected")} · ${pickup.district}`
          : t("ops.lane.redirected")
        : proposal.new_address?.line,
    stamp: t(
      `ops.stamp.${row.action === "deliver_as_normal" ? "delivered" : order.status}`,
    ),
    lines,
  };
}
