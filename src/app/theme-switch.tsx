"use client";

import { useState } from "react";
import { messages, type Locale } from "@/lib/i18n";
import { getTheme, THEME_COOKIE, type ThemePreference } from "@/lib/theme";
import { Icon } from "./ui";

const options = [["light", "sun"], ["dark", "moon"], ["system", "monitor"]] as const;

export default function ThemeSwitch({ locale, initialTheme }: { locale: Locale; initialTheme: ThemePreference }) {
  const t = messages[locale];
  const [theme, setTheme] = useState(initialTheme);

  function changeTheme(value: string) {
    const selected = getTheme(value);
    document.documentElement.dataset.theme = selected;
    document.cookie = `${THEME_COOKIE}=${selected}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    setTheme(selected);
  }

  // Three visible choices: every option and the current one are readable at a glance.
  return <div className="theme-switch" role="radiogroup" aria-label={t.appearance}>
    {options.map(([value, icon]) => <label key={value} title={t.themeNames[value]}>
      <input type="radio" name="theme" value={value} checked={theme === value} onChange={event => changeTheme(event.target.value)} />
      <Icon name={icon} /><span className="sr-only">{t.themeNames[value]}</span>
    </label>)}
  </div>;
}
