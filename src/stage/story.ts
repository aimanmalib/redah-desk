import { z } from "zod";
import type { TapePart } from "../../components/floor/tape";

const device = z.enum(["buyer", "rider"]);
const persona = z.object({ name: z.string(), place: z.string() });
const path = z.string().regex(/^\/(?![\/\\])/);
const beatSchema = z.object({
  id: z.string().min(1),
  rail: z.number().int().min(1).max(7),
  ops: path,
  chat: path.nullable(),
  rider: path.nullable(),
  side: path.nullable(),
  focus: z.array(device),
  headline: z.string(),
  caption: z.string(),
  status: z.partialRecord(device, z.string()),
  personas: z.partialRecord(device, persona).optional(),
});

export type Device = z.infer<typeof device>;
export type Persona = z.infer<typeof persona>;
export type Beat = z.infer<typeof beatSchema>;
export type DeskReport = { at: string; orders: number; districts: number };

const storySchema = z.object({
  autoplay_seconds: z.number().positive(),
  personas: z.object({ buyer: persona, rider: persona }),
  beats: z.array(beatSchema).min(1),
});

export type Story = z.infer<typeof storySchema>;

export function loadBeats(config: unknown): Story {
  const story = storySchema.parse(config);
  const ids = new Set<string>();
  for (const beat of story.beats) {
    if (ids.has(beat.id)) throw new Error(`Duplicate beat: ${beat.id}`);
    ids.add(beat.id);
    if (beat.side && (beat.chat || beat.rider))
      throw new Error(`Beat ${beat.id} cannot show a side column and a phone`);
    for (const phone of visibleDevices(beat, true)) {
      if (!beat.status[phone])
        throw new Error(`Beat ${beat.id} needs a status for ${phone}`);
    }
  }
  return story;
}

export function beatFromQuery(value: string | undefined, count: number) {
  if (!value || !/^-?\d+$/.test(value)) return 1;
  return Math.max(1, Math.min(count, Number(value)));
}

export function nextBeat(beat: number, count: number) {
  return Math.min(count, beat + 1);
}

export function prevBeat(beat: number) {
  return Math.max(1, beat - 1);
}

export function withEmbed(path: string) {
  const url = new URL(path, "http://stage.local");
  url.searchParams.set("embed", "1");
  return url.pathname + url.search + url.hash;
}

export function visibleDevices(beat: Beat, riderAvailable: boolean): Device[] {
  const shown: Device[] = [];
  if (beat.chat) shown.push("buyer");
  if (beat.rider && riderAvailable) shown.push("rider");
  return shown;
}

export function layoutOf(beat: Beat, riderAvailable: boolean) {
  if (beat.side) return "side";
  return visibleDevices(beat, riderAvailable).length ? "phones" : "wide";
}

export function railState(beat: Beat, steps: number) {
  return Array.from({ length: steps }, (_, index) => {
    const step = index + 1;
    if (step === beat.rail) return "current";
    return step < beat.rail ? "done" : "todo";
  });
}

export function focusOf(beat: Beat, riderAvailable: boolean) {
  const shown = visibleDevices(beat, riderAvailable);
  return beat.focus.filter((phone) => shown.includes(phone));
}

export function fillHeadline(
  text: string,
  report: Pick<DeskReport, "orders" | "districts">,
): TapePart[] {
  let stress = false;
  const parts: TapePart[] = [];
  for (const token of text.split(/(<\/?b>|\{orders\}|\{districts\})/)) {
    if (!token) continue;
    if (token === "<b>" || token === "</b>") {
      stress = token === "<b>";
      continue;
    }
    const part =
      token === "{orders}"
        ? { count: report.orders }
        : token === "{districts}"
          ? { count: report.districts }
          : { text: token };
    parts.push(stress ? { ...part, stress } : part);
  }
  return parts;
}
