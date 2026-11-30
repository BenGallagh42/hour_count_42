"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LANGUAGE_COOKIE, messages, type Locale } from "@/lib/i18n";

export default function LanguageSwitch({ locale }: { locale: Locale }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function changeLanguage(language: Locale) {
    document.cookie = `${LANGUAGE_COOKIE}=${language}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    startTransition(() => router.refresh());
  }

  return (
    <div className="language-switch" role="group" aria-label={messages[locale].language} aria-busy={pending}>
      {(["en", "fr"] as const).map(language => <button key={language} type="button" lang={language}
        aria-label={language === "en" ? "English" : "Français"} aria-pressed={locale === language}
        disabled={pending} onClick={() => changeLanguage(language)}>{language.toUpperCase()}</button>)}
    </div>
  );
}
