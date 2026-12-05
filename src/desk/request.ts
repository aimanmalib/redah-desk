import { cookies } from "next/headers";
import { defaultLocale, getDictionary, localeCookie } from "../lib/i18n";

export async function deskLocale() {
  const locale =
    (await cookies()).get(localeCookie)?.value === "ms" ? "ms" : defaultLocale;
  const dictionary = getDictionary(locale);
  return { locale, t: (key: string) => dictionary[key] ?? key };
}
