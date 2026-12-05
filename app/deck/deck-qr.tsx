"use client";

import { useState } from "react";

export function DeckQr() {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <>
      {/* The local QR endpoint can answer 404 when the public link closes. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="deck-qr"
        src="/api/public/qr"
        alt=""
        width={320}
        height={320}
        ref={(image) => {
          if (image?.complete && !image.naturalWidth) setFailed(true);
        }}
        onError={() => setFailed(true)}
      />
    </>
  );
}
