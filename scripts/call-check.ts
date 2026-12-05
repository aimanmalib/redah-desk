import { chromium, type Page } from "@playwright/test";
import samples from "../data/fixtures/voice/expected.json";
import wordsEn from "../locales/en/call.json";
import wordsMs from "../locales/ms/call.json";

async function check(page: Page, url: string) {
  const sample = Object.entries(samples).find(([, { transcript }]) =>
    transcript.startsWith("Saya dah pindah"),
  );
  if (!sample) throw new Error("Relocation sample missing");
  const [name] = sample;
  await page.goto(url);
  const answer = page.getByRole("button", {
    name: new RegExp(`^(${wordsEn["call.answer"]}|${wordsMs["call.answer"]})$`),
  });
  await answer.waitFor();
  const start = performance.now();
  await answer.click();
  const result = page.locator("[data-call-result]");
  await Promise.race([
    page.locator("[data-agent-caption]").filter({ hasText: /\S/ }).waitFor(),
    result.waitFor().then(async () => {
      throw new Error(await result.innerText());
    }),
  ]);
  await page
    .getByRole("button", {
      name: new RegExp(
        `^(${wordsEn["call.sample"]}|${wordsMs["call.sample"]})$`,
      ),
    })
    .click();
  const response = page.waitForResponse((response) =>
    new URL(response.url()).pathname.endsWith("/answer"),
  );
  await page.locator(`[data-sample="${name}"]`).click();
  const reply = await response;
  if (!reply.ok()) throw new Error(`Answer HTTP ${reply.status()}`);
  const { intent, status, say } = (await reply.json()) as {
    intent: string;
    status: string;
    say: string;
  };
  await result.filter({ hasText: say }).waitFor();
  console.log(
    `CALL OK ${intent} ${status} ${((performance.now() - start) / 1000).toFixed(1)}`,
  );
}

async function main() {
  const [, , id, override] = process.argv;
  if (!id) throw new Error("Usage: call-check.ts <orderId> [port]");
  const port = override ?? process.env.PORT ?? "3000";
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await check(
      page,
      `http://127.0.0.1:${port}/call/${encodeURIComponent(id)}`,
    );
  } finally {
    await browser.close();
  }
}

main().catch((error: unknown) => {
  console.error(
    `CALL FAILED ${error instanceof Error ? error.message.replace(/\s+/g, " ") : String(error)}`,
  );
  process.exitCode = 1;
});
