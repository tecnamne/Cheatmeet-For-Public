import { z } from "zod";

/**
 * Безопасный парсинг JSON с валидацией и fallback значениями
 */

/**
 * Безопасно парсит JSON строку с валидацией через Zod схему
 * @param jsonString - JSON строка для парсинга
 * @param schema - Zod схема для валидации
 * @param fallback - значение по умолчанию при ошибке
 * @returns валидные данные или fallback значение
 */
export function safeJsonParse<T>(
  jsonString: string | null | undefined,
  schema: z.ZodSchema<T>,
  fallback: T,
): T {
  if (!jsonString) {
    console.warn("🔶 safeJsonParse: пустая строка, возвращаем fallback");
    return fallback;
  }

  try {
    const parsed = JSON.parse(jsonString);
    const validated = schema.safeParse(parsed);

    if (validated.success) {
      return validated.data;
    } else {
      console.warn("🔶 safeJsonParse: валидация не пройдена:", {
        errors: validated.error.errors,
        data: parsed,
      });
      return fallback;
    }
  } catch (parseError) {
    console.warn("🔶 safeJsonParse: ошибка парсинга JSON:", {
      error: parseError,
      jsonString: jsonString.slice(0, 100) + "...",
    });
    return fallback;
  }
}

/**
 * Безопасно парсит JSON строку без валидации (только try/catch)
 * @param jsonString - JSON строка для парсинга
 * @param fallback - значение по умолчанию при ошибке
 * @returns распарсенные данные или fallback значение
 */
export function safeJsonParseSimple<T>(
  jsonString: string | null | undefined,
  fallback: T,
): T {
  if (!jsonString) {
    return fallback;
  }

  try {
    return JSON.parse(jsonString);
  } catch (parseError) {
    console.warn("🔶 safeJsonParseSimple: ошибка парсинга JSON:", {
      error: parseError,
      jsonString: jsonString.slice(0, 100) + "...",
    });
    return fallback;
  }
}

/**
 * Безопасно stringify объект в JSON
 * @param data - данные для stringify
 * @param fallback - строка по умолчанию при ошибке
 * @returns JSON строка или fallback
 */
export function safeJsonStringify(
  data: unknown,
  fallback: string = "{}",
): string {
  try {
    return JSON.stringify(data);
  } catch (stringifyError) {
    console.warn("🔶 safeJsonStringify: ошибка stringify:", {
      error: stringifyError,
      dataType: typeof data,
    });
    return fallback;
  }
}

/**
 * Схемы валидации для localStorage объектов
 */

// Схема для сессии интервью (расширенная)
export const interviewSessionSchema = z
  .object({
    session_id: z
      .union([z.string(), z.number()])
      .transform((val) => String(val)),
    position: z.string().optional(),
    job_url: z.string().optional(),
    jobUrl: z.string().optional(), // backward compatibility
    user_id: z
      .union([z.string(), z.number()])
      .optional()
      .transform((val) => (val ? String(val) : undefined)),
    goal: z.string().optional(),
    notes: z.array(z.string()).optional(),
    createdAt: z.string().optional(),
    status: z.string().optional(),
    is_resumed: z.boolean().optional(),
    history: z.any().optional(),
  })
  .passthrough(); // Позволяет дополнительные поля

// Схема для кэша истории сессий (массив сессий)
export const sessionHistoryCacheSchema = z.array(
  z.object({
    id: z.string(),
    position: z.string(),
    company: z.string().optional(),
    createdAt: z.string(), // Дата как строка для восстановления
    status: z.string().optional(),
  }),
);

// Схема для предупреждений о минутах
export const warningDataSchema = z.object({
  shown: z.boolean(),
  timestamp: z.number(),
  remainingMinutes: z.number().optional(),
  sessionId: z.string().optional(),
});

// Схема для восстановленной истории сессий (из reopen API)
export const restoredSessionHistorySchema = z.object({
  sessionId: z.union([z.string(), z.number()]),
  sessionInfo: z
    .object({
      position: z.string().optional(),
      goal: z.string().optional(),
      vacancy: z.string().optional(),
      vacancy_url: z.string().optional(),
      created_at: z.string().optional(),
      closed_at: z.string().nullable().optional(),
      is_active: z.boolean().optional(),
      duration_minutes: z.number().optional(),
      gemini_session_ready: z.boolean().optional(),
      gemini_cache_id: z.string().optional(),
    })
    .optional(),
  messages: z.array(
    z.object({
      id: z.union([z.string(), z.number()]).optional(),
      session_id: z.union([z.string(), z.number()]).optional(),
      message_type: z.string().optional(),
      role: z.enum(["user", "assistant"]).optional(),
      content: z.string(),
      timestamp: z.string().optional(),
      created_at: z.string().optional(),
      file_path: z.string().nullable().optional(),
    }),
  ),
  restoredAt: z.union([z.string(), z.number()]),
  statistics: z
    .object({
      total_messages: z.number().optional(),
      candidate_responses: z.number().optional(),
      ai_responses: z.number().optional(),
      transcriptions: z.number().optional(),
      user_messages: z.number().optional(),
    })
    .optional(),
});

// Типы для TypeScript
export type InterviewSession = z.infer<typeof interviewSessionSchema>;
export type SessionHistoryCache = z.infer<typeof sessionHistoryCacheSchema>;
export type WarningData = z.infer<typeof warningDataSchema>;
export type RestoredSessionHistory = z.infer<
  typeof restoredSessionHistorySchema
>;
