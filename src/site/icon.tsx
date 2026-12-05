import { ImageResponse } from "next/og";
import { ink, loadDisplayFont, paper, wordmark } from "./card";

export async function renderIcon(size: { width: number; height: number }) {
  const font = await loadDisplayFont();

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        background: paper,
        color: ink,
        fontFamily: font.name,
        fontWeight: font.weight,
        fontSize: size.height * 0.84,
        lineHeight: 1,
      }}
    >
      {wordmark[0]}
    </div>,
    { ...size, fonts: [font] },
  );
}
