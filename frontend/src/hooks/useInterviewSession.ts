import { useState, useEffect } from "react";
import { safeJsonParse, interviewSessionSchema } from "@/utils/safeJson";
import { useRouter } from "next/navigation";
import { useToken } from "./useToken";

interface LocalInterviewSession {
  session_id: string;
  position?: string;
  job_url?: string;
  jobUrl?: string; // backward compatibility
  goal?: string;
  user_id?: string; // изменено на опциональный string
}

interface UseInterviewSessionResult {
  session: LocalInterviewSession | null;
  isLoading: boolean;
  isValidSession: boolean;
}

/**
 * Hook для проверки и управления сессией интервью
 * Проверяет авторизацию и наличие валидной сессии интервью
 */
export function useInterviewSession(): UseInterviewSessionResult {
  const router = useRouter();
  const { token, isLoading: tokenLoading } = useToken();
  const [session, setSession] = useState<LocalInterviewSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isValidSession, setIsValidSession] = useState(false);

  useEffect(() => {
    const checkSession = async () => {
      try {
        // Проверяем авторизацию
        if (!token) {
          console.log("🔒 Пользователь не авторизован, редирект на login");
          router.push("/login");
          return;
        }

        // Получаем сессию из localStorage
        const sessionData = localStorage.getItem("interviewSession");

        if (!sessionData) {
          console.log("📝 Сессия не найдена, редирект на dashboard");
          router.push("/dashboard");
          return;
        }

        console.log("📄 Данные сессии из localStorage:", sessionData);

        let parsedSession: LocalInterviewSession;
        try {
          const safeSession = safeJsonParse(
            sessionData,
            interviewSessionSchema,
            null,
          );
          if (!safeSession) {
            console.error("❌ Невалидная сессия в localStorage");
            localStorage.removeItem("interviewSession");
            router.push("/dashboard");
            return;
          }
          parsedSession = safeSession as LocalInterviewSession;
          console.log("✅ Сессия успешно распарсена:", parsedSession);
        } catch (error) {
          console.error("❌ Ошибка парсинга сессии:", error);
          console.error("❌ Проблемные данные:", sessionData);
          localStorage.removeItem("interviewSession");
          router.push("/dashboard");
          return;
        }

        // Проверяем обязательные поля сессии
        console.log("🔍 Проверка полей сессии:", {
          session_id: parsedSession.session_id,
          position: parsedSession.position,
          user_id: parsedSession.user_id,
          fullSession: parsedSession,
        });

        // Проверяем только session_id как обязательное поле
        const hasSessionId =
          parsedSession.session_id &&
          String(parsedSession.session_id).trim() !== "";

        if (!hasSessionId) {
          console.error("❌ Отсутствует session_id:", {
            session_id: parsedSession.session_id,
            fullSessionData: parsedSession,
          });
          localStorage.removeItem("interviewSession");
          router.push("/dashboard");
          return;
        }

        console.log("✅ Сессия валидна локально:", parsedSession);
        setSession(parsedSession);
        setIsValidSession(true);
      } catch (error) {
        console.error("❌ Критическая ошибка проверки сессии:", error);
        console.error(
          "❌ Stack trace:",
          error instanceof Error ? error.stack : "No stack trace",
        );

        // В случае критической ошибки всё же делаем редирект
        localStorage.removeItem("interviewSession");
        router.push("/dashboard");
      } finally {
        setIsLoading(false);
      }
    };

    // Ждем загрузки токена
    if (!tokenLoading) {
      checkSession();
    }
  }, [token, tokenLoading, router]);

  return {
    session,
    isLoading: isLoading || tokenLoading,
    isValidSession,
  };
}
