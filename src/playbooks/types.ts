import { z } from "zod";
import actions from "../../config/actions.json";
import type { Action } from "../lib/types";

export type {
  Playbook,
  PlaybookContext,
  PlaybookMeta,
  Proposal,
} from "../lib/types";

export const actionEnum = z.enum(actions.menu as Action[]);
