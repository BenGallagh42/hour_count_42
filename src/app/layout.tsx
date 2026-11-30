import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getLocale, LANGUAGE_COOKIE, messages } from "@/lib/i18n";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = getLocale((await cookies()).get(LANGUAGE_COOKIE)?.value);
  return { title: "42 · Logtime", description: messages[locale].description, robots: { index: false, follow: false } };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = getLocale((await cookies()).get(LANGUAGE_COOKIE)?.value);
  return <html lang={locale}><body>{children}</body></html>;
}
