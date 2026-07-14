import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { ThemeProvider, themeBootstrapScript } from "@/features/preferences/theme-provider";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "RazTrader Desk", template: "%s · RazTrader Desk" },
  description: "A private, local-first investor watchlist and portfolio ledger.",
  applicationName: "RazTrader Desk",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f8fa" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1020" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
