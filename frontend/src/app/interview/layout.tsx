// Принудительный динамический рендеринг для proxy
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default function InterviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
