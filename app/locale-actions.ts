"use server";

import { cookies } from "next/headers";
import { localeCookie } from "../src/lib/i18n";

export async function setLocale(form: FormData) {
  const locale = form.get("locale");
  if (locale !== "ms" && locale !== "en") return;
  (await cookies()).set(localeCookie, locale, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
}
