import type { Metadata } from "next";
import { cookies } from "next/headers";
import localFont from "next/font/local";
import { getLocale, LANGUAGE_COOKIE, messages } from "@/lib/i18n";
import "./globals.css";

const bodyFont = localFont({ src: "./fonts/dm-sans-latin.woff2", variable: "--font-body", weight: "400 700", display: "swap" });
const displayFont = localFont({ src: "./fonts/space-grotesk-latin.woff2", variable: "--font-display", weight: "400 700", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const locale = getLocale((await cookies()).get(LANGUAGE_COOKIE)?.value);
  return { title: "42 · Logtime", description: messages[locale].description, robots: { index: false, follow: false } };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = getLocale((await cookies()).get(LANGUAGE_COOKIE)?.value);
  return <html lang={locale} className={`${bodyFont.variable} ${displayFont.variable}`}><body>{children}</body></html>;
}
