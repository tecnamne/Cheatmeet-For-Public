import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Политика обработки персональных данных | AI Interview Copilot",
  description:
    "Политика обработки персональных данных пользователей платформы AI Interview Copilot.",
  keywords:
    "политика обработки персональных данных, персональные данные, конфиденциальность, AI Interview Copilot",
};

export default function ConsentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
