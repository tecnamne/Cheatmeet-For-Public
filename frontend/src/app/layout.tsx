import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ActiveSessionsProvider } from "../components/ActiveSessionsProvider";
import { ToastProvider } from "../components/ToastProvider";
import { ApiInterceptorProvider } from "../components/ApiInterceptorProvider";
import ServerErrorProvider from "../components/ServerErrorProvider";
import MuiThemeProvider from "../components/MuiThemeProvider";

const inter = localFont({
  src: [
    {
      path: "../assets/fonts/inter/Inter-VariableFont_opsz,wght.ttf",
      style: "normal",
      weight: "100 900",
    },
    {
      path: "../assets/fonts/inter/Inter-Italic-VariableFont_opsz,wght.ttf",
      style: "italic",
      weight: "100 900",
    },
  ],
  variable: "--font-inter",
  display: "swap",
  preload: true,
  adjustFontFallback: false,
  fallback: [
    "system-ui",
    "-apple-system",
    "BlinkMacSystemFont",
    "Segoe UI",
    "sans-serif",
  ],
});

export const metadata: Metadata = {
  title: "AI Interview Copilot - Interview Platform",
  description: "Online interview platform with voice recording",
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body className={`${inter.variable} antialiased font-grotesk`}>
        <MuiThemeProvider>
          <ApiInterceptorProvider>
            <ServerErrorProvider>
              <ActiveSessionsProvider>
                <ToastProvider>{children}</ToastProvider>
              </ActiveSessionsProvider>
            </ServerErrorProvider>
          </ApiInterceptorProvider>
        </MuiThemeProvider>
      </body>
    </html>
  );
}
