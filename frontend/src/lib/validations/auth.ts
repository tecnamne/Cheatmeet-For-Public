import { z } from "zod";

/**
 * Функции валидации безопасности для защиты от различных типов атак
 * Каждая функция возвращает { valid: boolean, error?: string }
 */
const securityValidations = {
  // XSS Protection
  noXSS: (value: string): { valid: boolean; error?: string } => {
    const xssPatterns = [
      { regex: /<script[\s\S]*?>[\s\S]*?<\/script>/gi, name: "<script> тег" },
      { regex: /<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, name: "<iframe> тег" },
      { regex: /javascript:/gi, name: "javascript: протокол" },
      {
        regex: /on\w+\s*=/gi,
        name: "DOM event handler (onclick, onload, и т.д.)",
      },
      {
        regex: /&lt;script|&lt;iframe|&lt;object|&lt;embed/gi,
        name: "экранированный HTML тег",
      },
    ];
    for (const pattern of xssPatterns) {
      const match = value.match(pattern.regex);
      if (match) {
        return {
          valid: false,
          error: `Обнаружен опасный паттерн (XSS): ${pattern.name} — "${match[0]}"`,
        };
      }
    }
    return { valid: true };
  },

  // SQL Injection Protection - только критичные паттерны (см. docs/sql-injection-validation-refactoring.md)
  // Убраны общие слова (SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP) которые блокировали обычный текст
  // Оставлены только специфичные комбинации, редко встречающиеся в нормальной речи
  noSQLInjection: (value: string): { valid: boolean; error?: string } => {
    const sqlPatterns = [
      { regex: /\bUNION\s+(SELECT|ALL)/gi, name: "SQL инъекция UNION SELECT" },
      { regex: /;--/g, name: "SQL инъекция (;--)" },
      { regex: /\bxp_cmdshell\b/gi, name: "опасная команда xp_cmdshell" },
      {
        regex: /['"]?\s*OR\s+['"]?\s*1\s*=\s*1/gi,
        name: "SQL инъекция OR 1=1",
      },
    ];
    for (const pattern of sqlPatterns) {
      const match = value.match(pattern.regex);
      if (match) {
        return {
          valid: false,
          error: `Обнаружен опасный паттерн (SQL): ${pattern.name} — "${match[0]}"`,
        };
      }
    }
    return { valid: true };
  },

  // SQL Injection Protection для URL - ещё более облегчённая версия
  // Убраны паттерны которые могут встречаться в query параметрах (sp_, EXEC)
  noSQLInjectionForUrl: (value: string): { valid: boolean; error?: string } => {
    const sqlPatterns = [
      { regex: /\bUNION\s+(SELECT|ALL)/gi, name: "SQL инъекция UNION SELECT" },
      { regex: /;--/g, name: "SQL инъекция (;--)" },
      { regex: /\bxp_cmdshell\b/gi, name: "опасная команда xp_cmdshell" },
    ];
    for (const pattern of sqlPatterns) {
      const match = value.match(pattern.regex);
      if (match) {
        return {
          valid: false,
          error: `Обнаружен опасный паттерн (SQL): ${pattern.name} — "${match[0]}"`,
        };
      }
    }
    return { valid: true };
  },
};

/**
 * Функция санитизации входных данных
 */
const sanitizeInput = (value: string): string => {
  return value
    .trim()
    .replace(/\x00/g, "") // Удаляем null bytes
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ""); // Удаляем control characters
};

/**
 * Хелперы для .refine() с детальными сообщениями об ошибках
 * Каждая функция возвращает true/false для валидации и детальное сообщение об ошибке
 */
const refineXSS = (val: string) => securityValidations.noXSS(val).valid;
const refineXSSMsg = (val: string) => ({
  message:
    securityValidations.noXSS(val).error ||
    "Обнаружены потенциально опасные символы (XSS)",
});

const refineSQL = (val: string) =>
  securityValidations.noSQLInjection(val).valid;
const refineSQLMsg = (val: string) => ({
  message:
    securityValidations.noSQLInjection(val).error ||
    "Обнаружены потенциально опасные символы (SQL)",
});

const refineSQLUrl = (val: string) =>
  securityValidations.noSQLInjectionForUrl(val).valid;
const refineSQLUrlMsg = (val: string) => ({
  message:
    securityValidations.noSQLInjectionForUrl(val).error ||
    "Обнаружены потенциально опасные символы (SQL)",
});

// Отдельная схема для URL: только XSS + облегчённый SQL (без Command/LDAP/XML/Path - бэкенд защищён)
const safeUrlSchemaBase = () =>
  z
    .string()
    .trim()
    .url({ message: "Некорректный URL" })
    .max(500, { message: "URL слишком длинный" })
    .transform(sanitizeInput)
    .refine(refineXSS, refineXSSMsg)
    .refine(refineSQLUrl, refineSQLUrlMsg);

/**
 * Базовая схема email (переиспользуемая) - 2-слойная защита (XSS + SQL)
 * Command/LDAP/XML/Path защищены на бэкенде (см. docs/backend-injection-prevention-guide.md)
 */
export const emailSchema = z
  .string()
  .trim()
  .min(5, "Email должен содержать минимум 5 символов")
  .max(255, "Email не должен превышать 255 символов")
  .email("Введите корректный email адрес")
  .toLowerCase()
  .transform(sanitizeInput)
  .refine(
    (val) => securityValidations.noXSS(val).valid,
    (val) => ({
      message:
        securityValidations.noXSS(val).error ||
        "Обнаружены потенциально опасные символы (XSS)",
    }),
  )
  .refine(
    (val) => securityValidations.noSQLInjection(val).valid,
    (val) => ({
      message:
        securityValidations.noSQLInjection(val).error ||
        "Обнаружены потенциально опасные символы (SQL)",
    }),
  );

/**
 * Базовая схема пароля (переиспользуемая) - 2-слойная защита (XSS + SQL)
 * Command/LDAP/XML/Path защищены на бэкенде (см. docs/backend-injection-prevention-guide.md)
 */
export const passwordSchema = z
  .string()
  .trim()
  .min(8, "Пароль должен содержать минимум 8 символов")
  .max(128, "Пароль не должен превышать 128 символов")
  .transform(sanitizeInput)
  .refine(
    (val) => securityValidations.noXSS(val).valid,
    (val) => ({
      message:
        securityValidations.noXSS(val).error ||
        "Обнаружены потенциально опасные символы (XSS)",
    }),
  )
  .refine(
    (val) => securityValidations.noSQLInjection(val).valid,
    (val) => ({
      message:
        securityValidations.noSQLInjection(val).error ||
        "Обнаружены потенциально опасные символы (SQL)",
    }),
  );

/**
 * Схема валидации имени пользователя - 2-слойная защита (XSS + SQL)
 * Command/LDAP/XML/Path защищены на бэкенде (см. docs/backend-injection-prevention-guide.md)
 */
export const nameSchema = z
  .string()
  .trim()
  .min(1, "Введите имя")
  .max(20, "Имя не должно превышать 20 символов")
  .regex(
    /^[a-zA-Zа-яА-ЯёЁ\s]+$/,
    "Имя может содержать только буквы (латиница/кириллица) и пробелы",
  )
  .transform(sanitizeInput)
  .refine(
    (val) => securityValidations.noXSS(val).valid,
    (val) => ({
      message:
        securityValidations.noXSS(val).error ||
        "Обнаружены потенциально опасные символы (XSS)",
    }),
  )
  .refine(
    (val) => securityValidations.noSQLInjection(val).valid,
    (val) => ({
      message:
        securityValidations.noSQLInjection(val).error ||
        "Обнаружены потенциально опасные символы (SQL)",
    }),
  );

/**
 * Схема валидации для формы входа
 */
export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

/**
 * Тип данных формы входа
 */
export type LoginFormData = z.infer<typeof loginSchema>;

/**
 * Схемы для поэтапной регистрации
 */

// Шаг 1: Имя
export const registerStep1Schema = z.object({
  name: nameSchema,
});

// Шаг 2: Email
export const registerStep2Schema = z.object({
  email: emailSchema,
});

// Шаг 3: Пароли и согласия
export const registerStep3Schema = z
  .object({
    password: passwordSchema,
    confirmPassword: passwordSchema,
    agreeToPolicy: z
      .boolean()
      .refine(
        (val) => val === true,
        "Необходимо согласиться с политикой обработки данных",
      ),
    agreeToPersonalDataConsent: z
      .boolean()
      .refine(
        (val) => val === true,
        "Необходимо дать согласие на обработку персональных данных",
      ),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Пароли не совпадают",
    path: ["confirmPassword"],
  });

/**
 * Полная схема регистрации
 */
export const registerFullSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: passwordSchema,
    agreeToPolicy: z
      .boolean()
      .refine(
        (val) => val === true,
        "Необходимо согласиться с политикой обработки данных",
      ),
    agreeToPersonalDataConsent: z
      .boolean()
      .refine(
        (val) => val === true,
        "Необходимо дать согласие на обработку персональных данных",
      ),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Пароли не совпадают",
    path: ["confirmPassword"],
  });

/**
 * Типы данных форм регистрации
 */
export type RegisterStep1Data = z.infer<typeof registerStep1Schema>;
export type RegisterStep2Data = z.infer<typeof registerStep2Schema>;
export type RegisterStep3Data = z.infer<typeof registerStep3Schema>;
export type RegisterFullData = z.infer<typeof registerFullSchema>;

/**
 * Схема валидации токена восстановления - 2-слойная защита (XSS + SQL)
 */
export const tokenSchema = z
  .string()
  .trim()
  .min(1, "Токен обязателен")
  .max(256, "Недействительный токен")
  .regex(/^[A-Za-z0-9_-]+$/, "Недействительный формат токена")
  .transform(sanitizeInput)
  .refine(refineXSS, refineXSSMsg)
  .refine(refineSQL, refineSQLMsg);

/**
 * Схема валидации подтверждения пароля - 2-слойная защита (XSS + SQL)
 */
export const confirmPasswordSchema = z
  .string()
  .trim()
  .min(8, "Подтверждение пароля должно содержать минимум 8 символов")
  .max(128, "Подтверждение пароля не должно превышать 128 символов")
  .transform(sanitizeInput)
  .refine(refineXSS, refineXSSMsg)
  .refine(refineSQL, refineSQLMsg);

/**
 * Схема валидации для формы восстановления аккаунта
 */
export const recoverAccountSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

/**
 * Схема валидации для формы сброса пароля
 */
export const resetPasswordSchema = z
  .object({
    token: tokenSchema,
    password: passwordSchema,
    confirmPassword: confirmPasswordSchema,
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Пароли не совпадают",
    path: ["confirmPassword"],
  });

/**
 * Типы данных для форм восстановления и сброса пароля
 */
export type RecoverAccountFormData = z.infer<typeof recoverAccountSchema>;
export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

/**
 * Схема валидации для формы восстановления пароля (forgot password)
 */
export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

/**
 * Тип данных для формы восстановления пароля
 */
export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

// ===============================================
// DASHBOARD VALIDATION SCHEMAS
// ===============================================

/**
 * Утилиты для валидации файлов
 */
const fileValidations = {
  // Проверка MIME типов для резюме
  resumeMimeTypes: [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],

  // Проверка размера файла (в байтах)
  maxFileSize: 10 * 1024 * 1024, // 10MB

  // Проверка расширений файлов
  resumeExtensions: [".pdf", ".doc", ".docx"],

  // Валидация файла
  validateFile: (file: File) => {
    if (!file) return false;

    // Проверка размера
    if (file.size > fileValidations.maxFileSize) return false;

    // Проверка MIME типа
    if (!fileValidations.resumeMimeTypes.includes(file.type)) return false;

    // Проверка расширения
    const extension = "." + file.name.split(".").pop()?.toLowerCase();
    if (!fileValidations.resumeExtensions.includes(extension)) return false;

    return true;
  },
};

/**
 * Базовые схемы текста с 2-слойной защитой (XSS + SQL)
 * Command/LDAP/XML/Path защищены на бэкенде (см. docs/backend-injection-prevention-guide.md)
 */
const createSecureTextSchema = (
  minLength: number = 1,
  maxLength: number = 255,
) => {
  return z
    .string()
    .trim()
    .min(minLength, `Поле должно содержать минимум ${minLength} символов`)
    .max(maxLength, `Поле не должно превышать ${maxLength} символов`)
    .transform(sanitizeInput)
    .refine(refineXSS, refineXSSMsg)
    .refine(refineSQL, refineSQLMsg);
};

const createOptionalSecureTextSchema = (maxLength: number = 255) => {
  return z
    .string()
    .trim()
    .max(maxLength, `Поле не должно превышать ${maxLength} символов`)
    .transform(sanitizeInput)
    .refine(refineXSS, refineXSSMsg)
    .refine(refineSQL, refineSQLMsg)
    .optional();
};

const createRelaxedRichTextSchema = (maxLength: number = 5000) => {
  return z
    .string()
    .trim()
    .max(maxLength, `Поле не должно превышать ${maxLength} символов`)
    .transform(sanitizeInput)
    .refine(refineXSS, refineXSSMsg);
};

// Optional URL with 2-layer security (XSS + SQL, остальное на бэкенде)
const createOptionalSecureUrlSchema = (maxLength: number = 500) => {
  return z
    .string()
    .trim()
    .url({ message: "Некорректный URL" })
    .max(maxLength, { message: `URL слишком длинный (max ${maxLength})` })
    .transform(sanitizeInput)
    .refine(refineXSS, refineXSSMsg)
    .refine(refineSQLUrl, refineSQLUrlMsg)
    .optional();
};

/**
 * ГРУППА 1: Управление аккаунтом
 */

// 1.1 ChangePasswordForm
export const changePasswordSchema = z
  .object({
    oldPassword: passwordSchema,
    newPassword: passwordSchema,
    confirmPassword: passwordSchema,
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Пароли не совпадают",
    path: ["confirmPassword"],
  })
  .refine((data) => data.oldPassword !== data.newPassword, {
    message: "Новый пароль должен отличаться от старого",
    path: ["newPassword"],
  });

// 1.2 LinkEmailForm
export const linkEmailSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

// 1.3 DeleteAccountModal
export const deleteAccountSchema = z.object({
  password: passwordSchema,
  reason: createOptionalSecureTextSchema(500),
});

/**
 * ГРУППА 2: Профиль пользователя
 */

// 2.1 PersonalInfo - 2-слойная защита
export const personalInfoSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Поле должно содержать минимум 1 символов")
    .max(100, "Поле не должно превышать 100 символов")
    .regex(
      /^[a-zA-Zа-яА-ЯёЁ\s\-\.]+$/,
      "Имя может содержать только буквы, пробелы, дефисы и точки",
    )
    .transform(sanitizeInput)
    .refine(refineXSS, refineXSSMsg)
    .refine(refineSQL, refineSQLMsg),
  experience: createOptionalSecureTextSchema(2000),
});

// 2.2 ResumeUpload (для File объектов используем специальную валидацию)
export const resumeFileSchema = z.custom<File>(
  (file) => {
    if (!(file instanceof File)) return false;
    return fileValidations.validateFile(file);
  },
  {
    message: "Файл должен быть в формате PDF, DOC или DOCX и не превышать 10MB",
  },
);

/**
 * ГРУППА 3: Интервью и сессии
 */

// Project Creation (Модалка "Новое собеседование") - 2-слойная защита
export const projectStageIdSchema = z
  .string({
    required_error: "Укажите этап интервью",
  })
  .trim()
  .min(1, "Укажите этап интервью")
  .max(50, "Поле не должно превышать 50 символов")
  .transform(sanitizeInput)
  .refine(refineXSS, refineXSSMsg)
  .refine(refineSQL, refineSQLMsg);

export const projectVacancyUrlSchema = z
  .string()
  .trim()
  .url({ message: "Некорректный URL" })
  .max(500, "URL слишком длинный")
  .transform(sanitizeInput)
  .refine(refineXSS, refineXSSMsg)
  .refine(refineSQLUrl, refineSQLUrlMsg)
  .optional();

export const projectVacancyTextSchema =
  createRelaxedRichTextSchema(5000).optional();

export const createProjectSchema = z
  .object({
    vacancy_url: projectVacancyUrlSchema,
    vacancy_text: projectVacancyTextSchema,
    // job_title: ЯВНАЯ 2-УРОВНЕВАЯ ЗАЩИТА (XSS + SQL, остальное на бэкенде)
    job_title: z
      .string()
      .trim()
      .max(200, "Поле не должно превышать 200 символов")
      .transform(sanitizeInput)
      .refine(refineXSS, refineXSSMsg)
      .refine(refineSQL, refineSQLMsg)
      .optional(),
    // company_name: ЯВНАЯ 2-УРОВНЕВАЯ ЗАЩИТА (XSS + SQL, остальное на бэкенде)
    company_name: z
      .string()
      .trim()
      .max(200, "Поле не должно превышать 200 символов")
      .transform(sanitizeInput)
      .refine(refineXSS, refineXSSMsg)
      .refine(refineSQL, refineSQLMsg)
      .optional(),
    stage_id: projectStageIdSchema,
  })
  .refine((d) => d.vacancy_url || d.vacancy_text, {
    message: "Укажите ссылку или текст вакансии",
    path: ["vacancy_text"],
  });

// ОТДЕЛЬНЫЕ СХЕМЫ ПОЛЕЙ (гранулярная клиентская валидация) - 2-слойная защита
export const projectJobTitleSchema = z
  .string()
  .trim()
  .max(200, "Поле не должно превышать 200 символов")
  .transform(sanitizeInput)
  .refine(refineXSS, refineXSSMsg)
  .refine(refineSQL, refineSQLMsg)
  .optional();

export const projectCompanyNameSchema = z
  .string()
  .trim()
  .max(200, "Поле не должно превышать 200 символов")
  .transform(sanitizeInput)
  .refine(refineXSS, refineXSSMsg)
  .refine(refineSQL, refineSQLMsg)
  .optional();

/**
 * ГРУППА 5: Файловые операции
 */

// 5.1 Загрузка файлов резюме
export const fileUploadSchema = z.object({
  file: z
    .instanceof(File)
    .refine((file) => file.size <= 10 * 1024 * 1024, {
      message: "Размер файла не должен превышать 10MB",
    })
    .refine(
      (file) =>
        [
          "application/pdf",
          "application/msword",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ].includes(file.type),
      {
        message: "Поддерживаются только файлы PDF, DOC и DOCX",
      },
    ),
  description: createOptionalSecureTextSchema(),
});

// 5.2 URL резюме
export const resumeUrlSchema = z.object({
  url: safeUrlSchemaBase(),
  description: createOptionalSecureTextSchema(),
});

/**
 * Типы данных для dashboard форм
 */
export type ChangePasswordFormData = z.infer<typeof changePasswordSchema>;
export type LinkEmailFormData = z.infer<typeof linkEmailSchema>;
export type DeleteAccountFormData = z.infer<typeof deleteAccountSchema>;
export type PersonalInfoFormData = z.infer<typeof personalInfoSchema>;
export type FileUploadData = z.infer<typeof fileUploadSchema>;
export type ResumeUrlData = z.infer<typeof resumeUrlSchema>;
export type CreateProjectData = z.infer<typeof createProjectSchema>;

/**
 * Экспорт утилит для валидации файлов
 */
export {
  fileValidations,
  createSecureTextSchema,
  createOptionalSecureTextSchema,
  createOptionalSecureUrlSchema,
};
