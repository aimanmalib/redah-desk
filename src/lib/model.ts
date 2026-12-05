import { readFileSync } from "node:fs";
import { join } from "node:path";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { ZodType } from "zod";
import models from "../../config/models.json";

export interface Model {
  complete<T>(schema: ZodType<T>, prompt: string): Promise<T>;
  classify<T>(schema: ZodType<T>, text: string): Promise<T>;
}

async function structured<T>(
  schema: ZodType<T>,
  input: string,
  model: string,
): Promise<T> {
  const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    timeout: models.model_timeout_ms,
    maxRetries: 0,
  });
  const response = await client.responses.parse({
    model,
    input,
    text: { format: zodTextFormat(schema, "redah_result") },
  });
  if (response.output_parsed === null) throw new Error("model unavailable");
  return response.output_parsed;
}

export function openAIModelFor(names: {
  normalise: string;
  classify: string;
}): Model {
  return {
    complete: (schema, prompt) => structured(schema, prompt, names.normalise),
    classify: (schema, text) => structured(schema, text, names.classify),
  };
}

const openAIModel = openAIModelFor(models);

function fixture(...segments: string[]): string {
  return readFileSync(
    join(process.cwd(), "data", "fixtures", ...segments),
    "utf8",
  );
}

const fakeModel: Model = {
  async classify(schema, text) {
    const expected: Record<string, unknown> = JSON.parse(
      fixture("replies", "expected.json"),
    );
    for (const [name, reply] of Object.entries(expected)) {
      if (fixture("replies", name).trim() === text.trim()) {
        return schema.parse(reply);
      }
    }
    return schema.parse({
      intent: "unclear",
      place: null,
      evacuation_centre: false,
      district: null,
    });
  },
  async complete(schema, prompt) {
    for (const name of ["bulletin-landslide", "bulletin-landslide-live"]) {
      if (!prompt.trim().includes(fixture(`${name}.txt`).trim())) continue;
      const records: unknown = JSON.parse(fixture(`${name}.records.json`));
      const direct = schema.safeParse(records);
      return direct.success ? direct.data : schema.parse({ records });
    }
    const unavailable = schema.safeParse({
      records: [],
      note: "needs review: model unavailable",
    });
    if (unavailable.success) return unavailable.data;
    throw new Error("needs review: model unavailable");
  },
};

export function getModel(): Model {
  return process.env.REDAH_FAKE_MODEL === "1" ? fakeModel : openAIModel;
}
