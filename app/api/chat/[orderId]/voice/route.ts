import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { voiceExtension } from "../../../../../components/chat/voice-upload";
import { audio_extensions, max_bytes } from "../../../../../config/voice.json";
import { threadFor } from "../../../../../src/chat/thread";
import { handleVoice, voiceSamples } from "../../../../../src/chat/voice";
import { openDb } from "../../../../../src/db";
import { orderById } from "../../../../../src/orders/queries";

type Context = { params: Promise<{ orderId: string }> };

function uploadType(file: File) {
  if (voiceExtension(file.type)) return file.type;
  if (file.type && file.type !== "application/octet-stream") return;
  const extension = extname(file.name).slice(1).toLowerCase();
  return Object.entries(audio_extensions).find(
    ([, value]) => value === extension,
  )?.[0];
}

export async function POST(request: Request, { params }: Context) {
  const form = await request.formData().catch(() => null);
  const file = form?.get("audio");
  if (!(file instanceof File) || !file.size)
    return new Response(null, { status: 400 });
  if (file.size > max_bytes) return new Response(null, { status: 413 });
  const mime = uploadType(file);
  if (!mime) return new Response(null, { status: 415 });

  const { orderId } = await params;
  const db = openDb();
  try {
    if (!orderById(db, orderId)) return new Response(null, { status: 404 });
    const messageId = await handleVoice(
      db,
      orderId,
      Buffer.from(await file.arrayBuffer()),
      mime,
    );
    return Response.json({ messageId });
  } finally {
    db.close();
  }
}

function playback(
  request: Request,
  audio: Uint8Array<ArrayBuffer>,
  mime: string,
) {
  const headers = {
    "Content-Type": mime,
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  };
  const range = request.headers.get("range");
  if (!range)
    return new Response(audio, {
      headers: { ...headers, "Content-Length": String(audio.length) },
    });

  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  const start = match?.[1]
    ? Number(match[1])
    : Math.max(0, audio.length - Number(match?.[2]));
  const end =
    match?.[1] && match[2]
      ? Math.min(Number(match[2]), audio.length - 1)
      : audio.length - 1;
  if (!match || start > end)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${audio.length}` },
    });
  return new Response(audio.subarray(start, end + 1), {
    status: 206,
    headers: {
      ...headers,
      "Content-Range": `bytes ${start}-${end}/${audio.length}`,
      "Content-Length": String(end - start + 1),
    },
  });
}

function audioSource(orderId: string, query: URLSearchParams) {
  const db = openDb();
  try {
    if (!orderById(db, orderId)) return;
    const sample = query.get("sample");
    if (sample !== null) {
      const entry = /^\d+$/.test(sample) && voiceSamples[Number(sample)];
      if (entry) return { filename: entry[0], sample: true };
      return;
    }
    const message = threadFor(db, orderId).find(
      (row) => row.id === query.get("message"),
    );
    const path = message?.audio_path;
    if (message?.kind !== "voice" || !path) return;
    const filename = path.split(/[\\/]/).at(-1) ?? "";
    if (/^[a-f0-9]{64}\.(webm|mp4|mp3)$/.test(filename))
      return { filename, sample: false };
  } finally {
    db.close();
  }
}

export async function GET(request: Request, { params }: Context) {
  const { orderId } = await params;
  const source = audioSource(orderId, new URL(request.url).searchParams);
  if (!source) return new Response(null, { status: 404 });
  const { filename, sample } = source;
  const ext = extname(filename).slice(1);
  const mime = Object.entries(audio_extensions).find(
    ([, value]) => value === ext,
  )?.[0];
  const audio = await (
    sample
      ? readFile(join(process.cwd(), "data", "fixtures", "voice", filename))
      : readFile(join(process.cwd(), ".data", "voice", filename))
  ).catch(() => null);
  if (!mime || !audio) return new Response(null, { status: 404 });
  return playback(request, new Uint8Array(audio), mime);
}
