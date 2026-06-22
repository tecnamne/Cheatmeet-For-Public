// Хук для синхронизации токенов между NextAuth и localStorage
import { useSession } from "next-auth/react";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { secureLogout } from "@/lib/secureAuth";

export const useAuthSync = () => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const lastTokenRef = useRef<string | null>(null);
  const lastStatusRef = useRef<string | null>(null);
  const lastEmailRef = useRef<string | null>(null);
  const hasRedirectedRef = useRef<boolean>(false);

  useEffect(() => {
    const currentEmail = session?.user?.email || null;
    const currentToken = session?.accessToken || null;
    const currentProvider = session?.provider || null;

    // Пропускаем если ничего не изменилось
    if (
      lastStatusRef.current === status &&
      lastEmailRef.current === currentEmail &&
      lastTokenRef.current === currentToken &&
      lastStatusRef.current !== null
    ) {
      return;
    }

    // Логируем только при первом изменении статуса или смене пользователя
    if (
      lastStatusRef.current !== status &&
      (status === "authenticated" || status === "unauthenticated")
    ) {
      console.log("AuthSync status change:", {
        status,
        hasSession: !!session,
        hasAccessToken: !!session?.accessToken,
        provider: currentProvider,
        email: currentEmail,
      });
    }

    lastStatusRef.current = status;
    lastEmailRef.current = currentEmail;

    if (status === "loading") {
      return; // Не делаем ничего пока загружается
    }

    if (status === "authenticated" && session) {
      if (currentToken) {
        // Обновляем токен только если он действительно изменился
        if (lastTokenRef.current !== currentToken) {
          console.log("AuthSync: Updating token in cookies for", currentEmail);
          console.log(
            "⚙️ HttpOnly cookies set by server, no client-side token sync needed",
          );
          lastTokenRef.current = currentToken;

          // Не делаем автоматический редирект из useAuthSync
          // Пусть NextAuth redirect callback в auth.ts обрабатывает это
          // Это избежит race condition между сохранением токена и редиректом

          const currentPath = window.location.pathname;
          if (
            currentPath === "/" ||
            currentPath.startsWith("/login") ||
            currentPath.startsWith("/register")
          ) {
            console.log(
              "AuthSync: Token saved, NextAuth will handle redirect for",
              currentEmail,
            );
          }
        }
      } else {
        console.log(
          "AuthSync: Session authenticated but no token available for",
          currentEmail,
        );

        // Если сессия есть, но токена нет - возможно проблема с бэкендом
        // Попробуем обновить сессию один раз
        if (currentEmail && !hasRedirectedRef.current) {
          console.log(
            "AuthSync: No token but session exists, checking if this is a backend delay...",
          );
        }
      }
    } else if (status === "unauthenticated") {
      // Выполняем безопасный logout когда пользователь не аутентифицирован
      if (lastTokenRef.current !== null) {
        console.log("AuthSync: Performing secure logout");
        const performLogout = async () => {
          try {
            await secureLogout();
          } catch (error) {
            console.error("AuthSync: secureLogout failed:", error);
          }
        };
        performLogout();
        lastTokenRef.current = null;
        hasRedirectedRef.current = false; // Сбрасываем флаг редиректа
      }
    }
  }, [session, status, router]); // Добавляем router в зависимости

  return { session, status };
};
