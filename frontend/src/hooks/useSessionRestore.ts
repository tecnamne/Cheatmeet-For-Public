import { useEffect, useState, useCallback } from "react";
import {
  type SessionHistoryResponse,
  type SessionHistoryMessage,
} from "@/services/profileApi";
import {
  safeJsonParse,
  restoredSessionHistorySchema,
  interviewSessionSchema,
} from "../utils/safeJson";

// Тип транскрипции для компонента
export interface Transcription {
  id: string;
  text: string;
  timestamp: Date;
  isFinal: boolean;
  selected?: boolean;
  selectionOrder?: number;
}

// Расширенный тип для сообщений, поддерживающий разные версии API
interface ExtendedHistoryMessage {
  id: string;
  session_id: string;
  message_type: string; // Расширенный тип для поддержки всех вариантов
  content: string;
  file_path: string | null;
  created_at: string;
}

/**
 * Преобразует SessionHistoryMessage в Transcription
 */
function convertToTranscription(msg: SessionHistoryMessage): Transcription {
  return {
    id: msg.id,
    text: msg.content,
    timestamp: new Date(msg.created_at),
    isFinal: true, // Восстановленные транскрипции всегда финальные
  };
}

// Типы для сообщений из reopen API (не используется, но оставлен для совместимости)
// interface ReopenSessionMessage {
//   id: number
//   session_id: number
//   message_type: 'assistant' | 'user' | 'candidate_trans' | 'transcription'
//   content: string
//   created_at: string
// }

// interface RestoredSessionHistory {
//   sessionId: number
//   sessionInfo: {
//     position: string
//     goal: string
//     vacancy: string
//     vacancy_url: string
//     created_at: string
//     closed_at: string | null
//     is_active: boolean
//     duration_minutes: number
//     gemini_session_ready: boolean
//     gemini_cache_id: string
//   }
//   messages: ReopenSessionMessage[]
//   restoredAt: number
// }

interface UseSessionRestoreResult {
  isRestoring: boolean;
  restoredTranscriptions: Transcription[];
  restoredChatMessages: SessionHistoryMessage[];
  restoreError: string | null;
  clearRestoreError: () => void;
}

/**
 * Hook для восстановления истории возобновленной сессии
 * Извлекает историю из localStorage и подготавливает данные для восстановления
 */
export function useSessionRestore(): UseSessionRestoreResult {
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoredTranscriptions, setRestoredTranscriptions] = useState<
    Transcription[]
  >([]);
  const [restoredChatMessages, setRestoredChatMessages] = useState<
    SessionHistoryMessage[]
  >([]);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const clearRestoreError = useCallback(() => {
    setRestoreError(null);
  }, []);

  useEffect(() => {
    const restoreSessionHistory = async () => {
      try {
        // Сначала проверяем новую структуру данных из reopen API
        const restoredHistoryData = localStorage.getItem(
          "restoredSessionHistory",
        );
        if (restoredHistoryData) {
          const restoredHistory = safeJsonParse(
            restoredHistoryData,
            restoredSessionHistorySchema,
            null,
          );

          if (!restoredHistory) {
            console.warn(
              "Не удалось восстановить данные сессии из localStorage",
            );
            localStorage.removeItem("restoredSessionHistory");
            return;
          }

          setIsRestoring(true);

          // Разделяем сообщения по типам согласно новой структуре
          const transcriptions = restoredHistory.messages.filter(
            (msg) => msg.message_type === "transcription", // Только транскрипции интервьюера
          );

          const chatMessages = restoredHistory.messages.filter(
            (msg) =>
              msg.message_type === "user" || msg.message_type === "assistant",
          );

          // Преобразуем в формат SessionHistoryMessage и Transcription
          // Для восстановленных сессий сортируем от новых к старым (обратный порядок)
          const sessionHistoryTranscriptions = transcriptions
            .map(
              (msg): SessionHistoryMessage => ({
                id: String(msg.id || ""),
                session_id: String(msg.session_id || ""),
                message_type: (msg.message_type || "transcription") as
                  | "user"
                  | "assistant"
                  | "candidate_transcription",
                content: msg.content,
                file_path: null,
                created_at:
                  msg.created_at || msg.timestamp || new Date().toISOString(),
              }),
            )
            .sort(
              (a: SessionHistoryMessage, b: SessionHistoryMessage) =>
                new Date(b.created_at).getTime() -
                new Date(a.created_at).getTime(), // ОБРАТНАЯ сортировка
            );

          const sortedChatMessages = chatMessages
            .map(
              (msg): SessionHistoryMessage => ({
                id: String(msg.id || ""),
                session_id: String(msg.session_id || ""),
                message_type: (msg.role || msg.message_type || "user") as
                  | "user"
                  | "assistant"
                  | "candidate_transcription",
                content: msg.content,
                file_path: null,
                created_at:
                  msg.created_at || msg.timestamp || new Date().toISOString(),
              }),
            )
            .sort(
              (a: SessionHistoryMessage, b: SessionHistoryMessage) =>
                new Date(b.created_at).getTime() -
                new Date(a.created_at).getTime(), // ОБРАТНАЯ сортировка для восстановленных сессий
            );

          // Преобразуем в формат Transcription для компонента
          setRestoredTranscriptions(sessionHistoryTranscriptions.map(convertToTranscription));
          setRestoredChatMessages(sortedChatMessages);

          // Очищаем данные после использования
          localStorage.removeItem("restoredSessionHistory");
          setIsRestoring(false);
          return;
        }

        // Fallback: получаем данные сессии из старой структуры localStorage
        const sessionData = localStorage.getItem("interviewSession");
        if (!sessionData) {
          return;
        }

        const parsedSession = safeJsonParse(
          sessionData,
          interviewSessionSchema,
          null,
        );

        if (!parsedSession) {
          console.warn(
            "Не удалось восстановить данные сессии из localStorage (старая структура)",
          );
          localStorage.removeItem("interviewSession");
          return;
        }

        // Проверяем, есть ли флаг возобновленной сессии и история
        if (
          !(parsedSession as unknown as Record<string, unknown>).is_resumed ||
          !(parsedSession as unknown as Record<string, unknown>).history
        ) {
          return;
        }

        console.log(
          "🔄 Восстанавливаем историю сессии (старая структура):",
          parsedSession.session_id,
        );
        setIsRestoring(true);

        const history = (parsedSession as unknown as Record<string, unknown>)
          .history as SessionHistoryResponse;

        // Разделяем сообщения по типам (используем расширенную проверку)
        const transcriptions = history.messages.filter((msg) => {
          const messageType = (msg as ExtendedHistoryMessage).message_type;
          // Только транскрипции интервьюера, исключаем кандидата
          return messageType === "transcription";
        });

        const chatMessages = history.messages.filter(
          (msg) =>
            msg.message_type === "user" || msg.message_type === "assistant",
        );

        // Сортируем по времени создания
        const sortedTranscriptions = transcriptions.sort(
          (a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
        );

        const sortedChatMessages = chatMessages.sort(
          (a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
        );

        // Преобразуем в формат Transcription для компонента
        setRestoredTranscriptions(sortedTranscriptions.map(convertToTranscription));
        setRestoredChatMessages(sortedChatMessages);

        // Очищаем флаг восстановления из localStorage после обработки
        const updatedSession = { ...parsedSession } as Record<string, unknown>;
        delete updatedSession.is_resumed;
        delete updatedSession.history;
        localStorage.setItem(
          "interviewSession",
          JSON.stringify(updatedSession),
        );
      } catch (error) {
        console.error(
          "❌ Критическая ошибка при восстановлении истории сессии:",
          error,
        );
        setRestoreError(
          error instanceof Error ? error.message : "Неизвестная ошибка",
        );
      } finally {
        setIsRestoring(false);
      }
    };

    restoreSessionHistory();
  }, []);

  return {
    isRestoring,
    restoredTranscriptions,
    restoredChatMessages,
    restoreError,
    clearRestoreError,
  };
}
