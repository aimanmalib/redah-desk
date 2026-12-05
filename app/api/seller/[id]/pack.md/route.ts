import { loadPack, packDocument, packMarkdown, parsePackPeriod } from "../../../../../src/desk/pack";
import { deskLocale } from "../../../../../src/desk/request";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { locale, t }] = await Promise.all([params, deskLocale()]);
  const query = new URL(request.url).searchParams;
  const period = parsePackPeriod({
    from: query.get("from") ?? undefined,
    to: query.get("to") ?? undefined,
  });
  if (!period) return new Response(t("pack.invalid_period"), { status: 400 });

  try {
    return new Response(packMarkdown(packDocument(loadPack(id, period), locale)), {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": 'attachment; filename="redah-appeal-pack.md"',
        "Content-Language": locale,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response(t("pack.error"), { status: 500 });
  }
}
