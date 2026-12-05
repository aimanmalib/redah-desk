import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { Header } from "../components/header";
import { LocaleProvider } from "../components/locale-provider";
import clock from "../config/clock.json";
import { mode } from "../src/lib/clock";
import { defaultLocale, getDictionary, localeCookie, t } from "../src/lib/i18n";
import "./globals.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/700.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import "@fontsource-variable/jetbrains-mono";

export const metadata: Metadata = {
  title: t("app.name"),
  description: t("app.tagline"),
};

async function LocalizedLayout({ children }: { children: ReactNode }) {
  const chosen = (await cookies()).get(localeCookie)?.value;
  const locale = chosen === "ms" ? chosen : defaultLocale;
  return (
    <html lang={locale}>
      <body>
        <LocaleProvider locale={locale} dictionary={getDictionary(locale)}>
          <Header
            mode={mode()}
            demoNow={clock.demo_now}
            offlineModel={process.env.REDAH_FAKE_MODEL === "1"}
          />
          {children}
        </LocaleProvider>
      </body>
    </html>
  );
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <LocalizedLayout>{children}</LocalizedLayout>
    </Suspense>
  );
}
