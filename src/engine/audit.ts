import type { Db } from "../db";
import { statement } from "./statements";
import type { Action, AuditEntry, Level, Proposal } from "../lib/types";

export function writeAudit(db: Db, entry: AuditEntry, inputHash: string): void {
  statement(
    db,
    `
    INSERT INTO audit_entries (
      id, at, order_id, disruption_ids, order_before, playbook_id, playbook_version,
      proposal, guard_result, action_taken, actor, message_id, input_hash
    ) VALUES (
      @id, @at, @order_id, @disruption_ids, @order_before, @playbook_id, @playbook_version,
      @proposal, @guard_result, @action_taken, @actor, @message_id, @input_hash
    )
  `,
  ).run({
    ...entry,
    disruption_ids: JSON.stringify(entry.disruption_ids),
    order_before: JSON.stringify(entry.order_before),
    proposal: JSON.stringify(entry.proposal),
    guard_result: JSON.stringify(entry.guard_result),
    input_hash: inputHash,
  });
}

interface ProposalRow {
  rowid: number;
  order_id: string;
  proposal: string;
  action: Action;
}

export interface LatestProposal {
  rowid: number;
  order_id: string;
  proposal: Proposal;
  action: Action;
  level: Level | undefined;
}

export function latestProposals(db: Db): LatestProposal[] {
  const rows = statement(
    db,
    `
    SELECT rowid, order_id, proposal, action_taken AS action FROM audit_entries
    WHERE rowid IN (SELECT MAX(rowid) FROM audit_entries GROUP BY order_id)
    ORDER BY rowid
  `,
  ).all() as ProposalRow[];
  return rows.map((row) => {
    const proposal = JSON.parse(row.proposal) as Proposal;
    return { ...row, proposal, level: proposal.level };
  });
}
