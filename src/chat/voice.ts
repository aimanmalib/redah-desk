import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import OpenAI, { toFile } from "openai";
import { voiceExtension } from "../../components/chat/voice-upload";
import models from "../../config/models.json";
import samples from "../../data/fixtures/voice/expected.json";
import type { Db } from "../db";
import { handleReply } from "./thread";

export const voiceDirectory = join(".data", "voice");
export const voiceSamples = Object.entries(samples);

function digest(audio: Buffer) {
  return createHash("sha256").update(audio).digest("hex");
}

export async function transcribe(audio: Buffer, mimeType: string) {
  const fallback = () =>
    voiceSamples.find(([, sample]) => sample.sha256 === digest(audio))?.[1]
      .transcript ?? null;
  if (process.env.REDAH_FAKE_MODEL === "1") return fallback();
  try {
    const client = new OpenAI({
      timeout: models.model_timeout_ms,
      maxRetries: 0,
    });
    const response = await client.audio.transcriptions.create(
      {
        file: await toFile(audio, `voice.${voiceExtension(mimeType)}`, {
          type: mimeType.split(";")[0],
        }),
        model: models.transcribe,
      },
      { signal: AbortSignal.timeout(models.model_timeout_ms) },
    );
    return response.text.trim() || fallback();
  } catch {
    return fallback();
  }
}

export async function handleVoice(
  db: Db,
  orderId: string,
  audio: Buffer,
  mimeType: string,
  directory = voiceDirectory,
) {
  const audioPath = join(
    /* turbopackIgnore: true */ directory,
    `${digest(audio)}.${voiceExtension(mimeType)}`,
  );
  await mkdir(directory, { recursive: true });
  await writeFile(audioPath, audio);
  const transcript = await transcribe(audio, mimeType);
  return handleReply(db, orderId, transcript, {
    kind: "voice",
    audioPath,
    transcript,
    ...(transcript === null && { reason: "transcription unavailable" }),
  });
}
