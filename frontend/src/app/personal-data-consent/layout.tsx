import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Согласие на обработку персональных данных | AI Interview Copilot",
  description:
    "Согласие пользователя на обработку персональных данных в сервисе AI Interview Copilot.",
  keywords:
    "согласие на обработку персональных данных, персональные данные, обработка данных, AI Interview Copilot",
};

export default function PersonalDataConsentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
