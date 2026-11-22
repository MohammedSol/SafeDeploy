import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/navigation";
import { SystemIndicator, StatusPill } from "@/components/system-indicator";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SafeDeploy", template: "%s | SafeDeploy" },
  description: "Suivi des ventes et prévisions de chiffre d’affaires.",
};

const restoreTheme = `try {
  const theme = localStorage.getItem("safedeploy-theme");
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
} catch {}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: restoreTheme }} /></head>
      <body>
        <AppShell systemIndicator={<Suspense fallback={<StatusPill label="Vérification API" />}><SystemIndicator /></Suspense>}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
