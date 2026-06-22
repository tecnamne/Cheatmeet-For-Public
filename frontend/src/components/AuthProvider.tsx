"use client";

import { SessionProvider } from "next-auth/react";
import { createContext, useContext } from "react";
import { useToken } from "@/hooks/useToken";
import { useAuthSync } from "@/hooks/useAuthSync";

// Контекст для работы с токенами
interface User {
  id: string;
  email: string;
  name: string;
  exp: number;
}

interface TokenContextType {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string) => void;
  logout: () => void;
  refreshToken: () => Promise<void>;
}

const TokenContext = createContext<TokenContextType | null>(null);

export const useAuth = () => {
  const context = useContext(TokenContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

// Провайдер токенов
function TokenProvider({ children }: { children: React.ReactNode }) {
  const tokenData = useToken();
  // Синхронизируем токены между NextAuth и localStorage
  useAuthSync();

  return (
    <TokenContext.Provider value={tokenData}>{children}</TokenContext.Provider>
  );
}

export default function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SessionProvider
      refetchInterval={60} // Обновляем сессию каждую минуту
      refetchOnWindowFocus={true} // Включаем обновление при фокусе
      refetchWhenOffline={false}
    >
      <TokenProvider>{children}</TokenProvider>
    </SessionProvider>
  );
}
