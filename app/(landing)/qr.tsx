"use client";

import Image from "next/image";
import { useState } from "react";

export function TryQr({ caption }: { caption: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <figure className="landing-qr">
      <Image
        src="/api/public/qr"
        alt=""
        width={160}
        height={160}
        unoptimized
        onError={() => setFailed(true)}
      />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
