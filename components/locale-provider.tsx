"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Dictionary, Locale } from "../src/lib/i18n";

const LocaleContext = createContext<{ locale: Locale; dictionary: Dictionary }>(
  {
    locale: "en",
    dictionary: {},
  },
);

export function LocaleProvider({
  locale,
  dictionary,
  children,
}: {
  locale: Locale;
  dictionary: Dictionary;
  children: ReactNode;
}) {
  return (
    <LocaleContext.Provider value={{ locale, dictionary }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const { locale, dictionary } = useContext(LocaleContext);
  return { locale, t: (key: string) => dictionary[key] ?? key };
}
