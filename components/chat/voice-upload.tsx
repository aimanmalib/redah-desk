import { audio_extensions } from "../../config/voice.json";

export function voiceExtension(type: string) {
  const mime = type.split(";")[0].trim().toLowerCase();
  return Object.entries(audio_extensions).find(([key]) => key === mime)?.[1];
}

export function voiceForm(blob: Blob) {
  const extension = voiceExtension(blob.type);
  if (!extension) return;
  const form = new FormData();
  form.set("audio", blob, `voice.${extension}`);
  return form;
}
