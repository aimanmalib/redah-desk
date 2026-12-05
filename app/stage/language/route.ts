import settings from "../../../config/stage.json";
import { beatFromQuery } from "../../../src/stage/story";
import { setLocale } from "../../locale-actions";

export async function POST(request: Request) {
  const form = await request.formData().catch(() => new FormData());
  await setLocale(form);
  const value = form.get("beat");
  const beat = beatFromQuery(
    typeof value === "string" ? value : undefined,
    settings.beats.length,
  );
  return new Response(null, {
    status: 303,
    headers: { Location: `/stage?beat=${beat}` },
  });
}
