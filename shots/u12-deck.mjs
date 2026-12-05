import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const origin = "http://127.0.0.1:3121";
const browser = await chromium.launch();

async function capture(page, slide, suffix = "") {
  await page.goto(`${origin}/deck?slide=${slide}`);
  await page
    .locator(".deck-counter")
    .getByText(`${slide} / 10`, { exact: true })
    .waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
  const number = String(slide).padStart(2, "0");
  await page.screenshot({ path: `shots/u12-deck-${number}${suffix}.png` });
}

async function checkSlides(page, mobile) {
  const layout = await page.locator(".deck-slide").evaluateAll((slides) =>
    slides.map((slide) => {
      const tape = slide.querySelector(".floor-tape");
      const paper = tape.querySelector(".floor-tape-paper");
      const text = document.createRange();
      text.selectNodeContents(paper);
      const bounds = tape.getBoundingClientRect();
      const lines = [...text.getClientRects()];
      const roll = slide.querySelector(".deck-roll");
      const slideBounds = slide.getBoundingClientRect();
      return {
        width: document.documentElement.scrollWidth,
        height: slide.clientHeight,
        figures: [...slide.querySelectorAll(".deck-figure strong")].map(
          (figure) => Number.parseFloat(getComputedStyle(figure).fontSize),
        ),
        textFits: lines.every((rect) => rect.right <= bounds.right - 10),
        wraps: lines.some((rect) => Math.abs(rect.top - lines[0].top) > 1),
        rollFits: roll.getBoundingClientRect().bottom <= slideBounds.bottom,
      };
    }),
  );
  assert.equal(layout.length, 10);
  for (const [
    index,
    { width, height, figures, textFits, wraps, rollFits },
  ] of layout.entries()) {
    assert.equal(
      width,
      mobile ? 390 : 1280,
      `slide ${index + 1} document width`,
    );
    if (!mobile) {
      assert.ok(
        figures.every((size) => size >= 96),
        `slide ${index + 1} figure size`,
      );
      assert.ok(rollFits, `slide ${index + 1} content fits`);
      assert.equal(height, 720, `slide ${index + 1} height`);
      assert.ok(
        textFits && !wraps,
        `slide ${index + 1} headline fits on one line`,
      );
    }
  }
}

async function checkKeys(page) {
  for (const [key, slide] of [
    ["ArrowLeft", 9],
    ["PageUp", 8],
    ["ArrowRight", 9],
    ["PageDown", 10],
    ["Space", 10],
    ["ArrowLeft", 9],
    ["Space", 10],
  ]) {
    await page.keyboard.press(key);
    await page
      .locator(".deck-counter")
      .getByText(`${slide} / 10`, { exact: true })
      .waitFor();
  }
}

try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  for (let slide = 1; slide <= 10; slide++) await capture(page, slide);
  await checkSlides(page, false);
  await checkKeys(page);
  const demo = page.locator(".deck-slide:nth-child(9) .deck-demo-link a");
  const site = JSON.parse(await readFile("config/site.json", "utf8"));
  assert.equal(await demo.getAttribute("href"), new URL("/try", site.url).href);
  assert.equal(
    await page
      .locator(".deck-slide:first-child .deck-photo")
      .evaluate((image) => image.complete && image.naturalWidth > 0),
    true,
  );
  await page.pdf({
    path: "shots/redah-deck.pdf",
    preferCSSPageSize: true,
    printBackground: true,
  });

  const figures = await page
    .locator(".deck-slide:nth-child(3) .deck-figure strong")
    .allTextContents();
  console.log("Slide 3 figures:", figures.join(", "));
  const replay = await page
    .locator(".deck-policy .deck-figure strong")
    .allTextContents();
  console.log("Slide 6 figures (failed, left by policy):", replay.join(", "));

  await page
    .context()
    .addCookies([{ name: "redah_locale", value: "ms", url: origin }]);
  for (let slide = 1; slide <= 3; slide++) await capture(page, slide, "-ms");
  await checkSlides(page, false);
  await page.setViewportSize({ width: 390, height: 844 });
  await checkSlides(page, true);
  await page.context().clearCookies();
  await page.reload();
  await page.locator(".deck-counter").waitFor();
  await checkSlides(page, true);
} finally {
  await browser.close();
}
