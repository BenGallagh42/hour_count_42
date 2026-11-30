import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "42 · Logtime",
  description: "Tes heures de connexion à 42, mois par mois, depuis septembre 2026.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}
