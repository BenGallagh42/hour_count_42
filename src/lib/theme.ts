export type ThemePreference = "system" | "light" | "dark";
export const THEME_COOKIE = "logtime42_theme";
export const getTheme = (value?: string): ThemePreference => value === "light" || value === "dark" ? value : "system";
