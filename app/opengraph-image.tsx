import { ImageResponse } from "next/og";
import site from "../config/site.json";
import {
  credit,
  descriptionLines,
  floor,
  ink,
  loadBodyFont,
  loadDisplayFont,
  paper,
  secondaryInk,
  wordmark,
} from "../src/site/card";

export const alt = site.description;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const [displayFont, bodyFont] = await Promise.all([
    loadDisplayFont(),
    loadBodyFont(),
  ]);

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        padding: 48,
        background: floor,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          padding: "40px 56px",
          border: `2px solid ${ink}`,
          background: paper,
          color: ink,
          fontFamily: bodyFont.name,
          fontWeight: bodyFont.weight,
        }}
      >
        <div
          style={{
            fontFamily: displayFont.name,
            fontWeight: displayFont.weight,
            fontSize: 162,
            lineHeight: 1,
          }}
        >
          {wordmark}
        </div>
        {descriptionLines.map((line) => (
          <div key={line} style={{ fontSize: 38, marginTop: 12 }}>
            {line}
          </div>
        ))}
        <div style={{ color: secondaryInk, fontSize: 24, marginTop: "auto" }}>
          {credit}
        </div>
      </div>
    </div>,
    { ...size, fonts: [displayFont, bodyFont] },
  );
}
