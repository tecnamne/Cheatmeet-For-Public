import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Пользовательское соглашение | AI Interview Copilot",
  description:
    "Условия использования платформы AI Interview Copilot и порядок предоставления услуг.",
  keywords:
    "пользовательское соглашение, условия использования, публичная оферта, AI Interview Copilot",
};

export default function TermsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
