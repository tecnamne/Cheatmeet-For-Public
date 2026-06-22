# AI Interview Copilot Backend API

AI Interview Copilot - это платформа для подготовки к собеседованиям с AI-ментором, которая помогает кандидатам тренироваться и получать персонализированную обратную связь.

## Технический стек

- **Backend**: FastAPI (Python 3.12)
- **База данных**: PostgreSQL с SQLAlchemy ORM
- **AI сервис**: Google Gemini AI
- **Аутентификация**: JWT токены + OAuth (Google, VK)
- **Real-time**: WebSocket с enterprise security (эфемерные токены, heartbeat, rate limiting)
- **Email**: SMTP с HTML шаблонами
- **Аналитика**: Amplitude для трекинга событий

## Навигация по API

### Основные эндпоинты
- [Аутентификация и регистрация](#аутентификация-и-регистрация)
  - [WebSocket Security Token](#post-apiauthws-token) 🔐
- [Профиль пользователя](#профиль-пользователя)
- [Управление файлами](#управление-файлами)
- [Конструктор резюме](#конструктор-резюме)
- [Проекты подготовки к интервью](#проекты-подготовки-к-интервью)
- [Сессии интервью](#сессии-интервью)
- [Тарифы и минуты](#тарифы-и-минуты)
- [Блог](#блог)
- [Email сервис](#email-сервис)

### Административные эндпоинты
- [Администрирование минут](#администрирование-минут)
- [Мониторинг сессий](#мониторинг-сессий)
- [Статистика регистраций](#статистика-регистраций)
- [Amplitude аналитика](#amplitude-аналитика)

### WebSocket соединения 🔐
- [Система безопасности WebSocket](#-система-безопасности-websocket) ⚠️ **НОВОЕ**
- [WebSocket чат](#websocket-чат)
- [WebSocket транскрипция](#websocket-транскрипция) 
- [WebSocket транскрипция кандидата](#websocket-транскрипция-кандидата)
- [WebSocket AI аватар](#websocket-ai-аватар)

---

## Аутентификация и регистрация

### POST /api/backend/auth/register

Регистрация нового пользователя через form data.

**Заголовки запроса:**
```http
Content-Type: application/x-www-form-urlencoded
```

**Тело запроса:**
```
email=user@example.com&password=securepassword123&name=John Doe
```

**Ответ (200):**
```json
{
  "message": "User registered successfully"
}
```

**Примеры ошибок:**
```json
// 400 - Email уже существует
{
  "detail": "Email already registered"
}

// 429 - Превышен лимит регистраций
{
  "detail": {
    "error": "registration_limit_reached",
    "message": "Достигнут лимит регистраций (100 пользователей за 30 дней). Для получения доступа свяжитесь с нами: privacy@example.com",
    "current_registrations": 100,
    "limit": 100,
    "contact_email": "privacy@example.com",
    "retry_after_days": 5
  }
}
```

### POST /api/backend/auth/register-json

Регистрация нового пользователя через JSON.

**Заголовки запроса:**
```http
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "email": "user@example.com",
  "password": "securepassword123",
  "name": "John Doe"
}
```

**Ответ (200):**
```json
{
  "message": "User registered successfully"
}
```

### POST /api/backend/auth/login

Авторизация пользователя (OAuth2 стандарт).

**Заголовки запроса:**
```http
Content-Type: application/x-www-form-urlencoded
```

**Тело запроса:**
```
username=user@example.com&password=securepassword123
```

**Ответ (200):**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600
}
```

**Примеры ошибок:**
```json
// 401 - Неверные учетные данные
{
  "detail": "Incorrect email or password"
}

// 403 - Аккаунт удален
{
  "detail": "Account has been deleted"
}
```

### POST /api/backend/auth/login-remember

Авторизация с функцией "Запомнить меня".

**Заголовки запроса:**
```http
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "email": "user@example.com",
  "password": "securepassword123",
  "remember_me": true
}
```

**Ответ (200):**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600,
  "user": {
    "id": 1,
    "email": "user@example.com",
    "name": "John Doe"
  }
}
```

### POST /api/backend/auth/refresh

Обновление access токена.

**Заголовки запроса:**
```http
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Ответ (200):**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600
}
```

### POST /api/backend/auth/auto-login

Автоматический вход через remember токен.

**Заголовки запроса:**
```http
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Ответ (200):**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600,
  "user": {
    "id": 1,
    "email": "user@example.com",
    "name": "John Doe"
  }
}
```

### PUT /api/backend/auth/change-password

Смена пароля пользователя.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "old_password": "oldpassword123",
  "new_password": "newpassword123"
}
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Пароль успешно изменен"
}
```

**Примеры ошибок:**
```json
// 400 - Неверный старый пароль
{
  "detail": "Неверный старый пароль"
}

// 400 - Новый пароль слишком короткий
{
  "detail": "Новый пароль должен содержать минимум 8 символов"
}

// 401 - Неавторизованный доступ
{
  "detail": "Not authenticated"
}
```

### POST /api/backend/auth/logout

Выход из системы с отзывом токенов.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "message": "Successfully logged out"
}
```

### GET /api/backend/auth/status

Проверка статуса авторизации.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "authenticated": true,
  "user": {
    "id": 1,
    "email": "user@example.com",
    "name": "John Doe",
    "minutes": 120,
    "profile_tariff": "basic"
  }
}
```

### POST /api/backend/auth/forgot-password

Запрос на восстановление пароля.

**Заголовки запроса:**
```http
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "email": "user@example.com"
}
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Инструкции по восстановлению пароля отправлены на ваш email"
}
```

### POST /api/backend/auth/reset-password

Сброс пароля по токену.

**Заголовки запроса:**
```http
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "token": "secure_reset_token",
  "new_password": "newpassword123"
}
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Пароль успешно изменен"
}
```

### DELETE /api/backend/auth/delete-account

Удаление аккаунта пользователя.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "password": "currentpassword123",
  "reason": "Больше не нужен аккаунт"
}
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Аккаунт успешно удален. Восстановление возможно в течение 180 дней.",
  "recovery_expires_at": "2025-02-01T10:30:00Z"
}
```

### POST /api/backend/auth/recover-account

Восстановление удаленного аккаунта.

**Заголовки запроса:**
```http
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "email": "user@example.com",
  "password": "currentpassword123"
}
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Аккаунт успешно восстановлен"
}
```

### GET /api/backend/auth/delete-account-from-email

Страница удаления аккаунта из email (GET запрос возвращает HTML).

**Параметры запроса:**
```
?token=secure_delete_token_from_email
```

**Ответ (200):** HTML страница с формой подтверждения удаления

### DELETE /api/backend/auth/delete-account-from-email

Удаление аккаунта из приветственного письма.

**Параметры запроса:**
```
?token=secure_delete_token_from_email
```

**Ответ (200):**
```json
{
  "message": "Account deleted successfully"
}
```

### GET /api/backend/auth/registration-limit

Информация о лимитах регистрации.

**Ответ (200):**
```json
{
  "current_registrations": 85,
  "limit": 100,
  "remaining": 15,
  "limit_reached": false,
  "contact_email": "privacy@example.com"
}
```

## OAuth Аутентификация

### GET /api/backend/auth/google

Инициация OAuth авторизации через Google.

**Ответ (302):** Редирект на Google OAuth

### GET /api/backend/auth/google/callback

Callback обработчик OAuth от Google.

**Параметры запроса:**
```
?code=authorization_code&state=random_state
```

**Ответ (302):** Редирект на фронтенд с токенами

### GET /api/backend/auth/google/remember

Инициация OAuth авторизации через Google с remember me.

**Ответ (302):** Редирект на Google OAuth

### GET /api/backend/auth/google/callback-remember

Callback обработчик OAuth от Google с remember me.

**Параметры запроса:**
```
?code=authorization_code&state=random_state
```

**Ответ (302):** Редирект на фронтенд с токенами

### GET /api/backend/auth/vk

Инициация OAuth авторизации через VK.

**Ответ (302):** Редирект на VK OAuth

### GET /api/backend/auth/vk/callback

Callback обработчик OAuth от VK.

**Параметры запроса:**
```
?code=authorization_code&state=random_state
```

**Ответ (302):** Редирект на фронтенд с токенами

## NextAuth.js интеграция

### POST /api/backend/auth/oauth/callback

OAuth callback для NextAuth.js интеграции.

**Заголовки запроса:**
```http
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "provider": "google",
  "email": "user@example.com",
  "name": "John Doe",
  "google_id": "1234567890"
}
```

**Ответ (200):**
```json
{
  "success": true,
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user_id": 1,
  "message": "Authentication successful"
}
```

### POST /api/backend/auth/verify-token

Проверка токенов для NextAuth.js.

**Заголовки запроса:**
```http
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Ответ (200):**
```json
{
  "valid": true,
  "user_id": 1,
  "email": "user@example.com",
  "name": "John Doe",
  "message": "Token is valid"
}
```

### POST /api/auth/ws-token

Создание эфемерного токена для WebSocket подключений (система безопасности).

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "session_id": 123,
  "channel": "chat"
}
```

**Параметры:**
- `session_id` (required) - ID активной сессии пользователя
- `channel` (required) - Тип соединения: `"chat"`, `"transcription"`, `"candidate-transcription"`

**Ответ (200):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c",
  "expires_in": 120
}
```

**Особенности эфемерного токена:**
- ⏱️ **TTL**: 120 секунд (2 минуты)
- 🔐 **JTI**: Одноразовый, нельзя переиспользовать
- 📱 **Привязка**: К пользователю, сессии и типу соединения
- 🔄 **Обновление**: Требуется новый токен для каждого подключения

**Примеры ошибок:**
```json
// 400 - Неверный канал
{
  "detail": "Invalid channel. Must be one of: chat, transcription, candidate-transcription"
}

// 401 - Не авторизован
{
  "detail": "Not authenticated"
}

// 404 - Сессия не найдена
{
  "detail": "Active session not found"
}

// 403 - Доступ к сессии запрещен
{
  "detail": "Access to session denied"
}

// 500 - Ошибка генерации токена
{
  "detail": "Token generation failed"
}
```

---

## Профиль пользователя

### GET /api/backend/profile

Получение информации о профиле.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "id": 1,
  "email": "user@example.com",
  "name": "John Doe",
  "experience": "3 года опыта в разработке на Python",
  "minutes": 120,
  "profile_tariff": "basic",
  "created_at": "2024-01-15T10:30:00Z"
}
```

### PUT /api/backend/profile

Обновление профиля пользователя.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "name": "John Smith",
  "experience": "5 лет опыта в разработке веб-приложений"
}
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Профиль успешно обновлен",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "name": "John Smith",
    "experience": "5 лет опыта в разработке веб-приложений"
  }
}
```

---

## Управление файлами

### POST /api/backend/files/upload-resume

Загрузка резюме пользователя.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: multipart/form-data
```

**Тело запроса:**
```
file: [PDF файл резюме]
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Резюме успешно загружено",
  "file_info": {
    "filename": "resume.pdf",
    "size": 245760,
    "upload_date": "2025-08-01T10:30:00Z"
  }
}
```

### PUT /api/backend/files/resume

Замена существующего резюме.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: multipart/form-data
```

**Тело запроса:**
```
file: [PDF файл резюме]
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Резюме успешно обновлено"
}
```

### GET /api/backend/files/resume

Получение информации о резюме.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "has_resume": true,
  "filename": "resume.pdf",
  "size": 245760,
  "upload_date": "2025-08-01T10:30:00Z"
}
```

### GET /api/backend/files/resume/download

Скачивание резюме.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):** Файл PDF резюме

### DELETE /api/backend/files/resume

Удаление резюме.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Резюме успешно удалено"
}
```

---

## Конструктор резюме

Система конструктора резюме предоставляет полный цикл создания профессионального резюме с использованием AI технологий:

**Основные возможности:**
- Импорт резюме из файлов (PDF, DOCX) или по URL
- AI парсинг и структурирование данных 
- Интерактивное редактирование через форму
- Генерация и регенерация контента с AI
- Улучшение текста для различных позиций
- Экспорт в PDF и DOCX форматы
- Анализ уникальности для избежания AI-детекции

### POST /api/backend/resume/import

Импорт резюме из файла или URL с AI парсингом.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: multipart/form-data
```

**Тело запроса:**
```
# Вариант 1: Загрузка файла
file: [PDF или DOCX файл резюме]

# Вариант 2: Импорт по URL
url: https://example.com/resume.pdf

# Вариант 3: Создание пустого резюме
# (не передавать ни file, ни url)
```

**Ответ (200) - успешный импорт:**
```json
{
  "success": true,
  "resume_id": 1,
  "has_data": true,
  "message": "Резюме успешно импортировано и обработано AI",
  "error": null
}
```

**Ответ (200) - создание пустого резюме:**
```json
{
  "success": true,
  "resume_id": 2,
  "has_data": false,
  "message": "Создано пустое резюме"
}
```

**Примеры ошибок:**
```json
// 400 - Неверные параметры
{
  "detail": "Provide either URL or file, not both"
}

// 422 - Ошибка обработки файла
{
  "detail": "Unsupported file format. Please use PDF or DOCX"
}

// 500 - Ошибка AI сервиса
{
  "detail": "AI parsing failed: service unavailable"
}
```

### GET /api/backend/resume/{resume_id}/form

Получение данных резюме для редактирования в форме.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "resume_id": 1,
  "personal_info": {
    "full_name": "Иван Петров",
    "email": "ivan@example.com",
    "phone": "+7 (999) 123-45-67",
    "location": "Москва, Россия"
  },
  "summary": "Опытный Python разработчик с 5-летним стажем...",
  "work_experiences": [
    {
      "id": 1,
      "position": "Senior Python Developer",
      "company_name": "Tech Corp",
      "location": "Москва",
      "start_date": "2022-01-15",
      "end_date": null,
      "is_current": true,
      "description": "Разработка веб-приложений на Django и FastAPI",
      "enhanced_description": "Руководил командой из 3 разработчиков..."
    }
  ],
  "educations": [
    {
      "id": 1,
      "institution": "МГУ им. Ломоносова",
      "degree": "Бакалавр",
      "field_of_study": "Прикладная математика и информатика",
      "start_date": "2015-09-01",
      "end_date": "2019-06-30",
      "education_type": "higher",
      "description": "Изучение алгоритмов и структур данных"
    }
  ],
  "skills": [
    {
      "id": 1,
      "skill_name": "Python",
      "category": "technical",
      "proficiency_level": 5
    },
    {
      "id": 2,
      "skill_name": "Лидерство",
      "category": "soft",
      "proficiency_level": 4
    }
  ]
}
```

**Примеры ошибок:**
```json
// 404 - Резюме не найдено
{
  "detail": "Resume not found"
}

// 403 - Доступ запрещен
{
  "detail": "Access denied to this resume"
}
```

### PUT /api/backend/resume/{resume_id}/form

Обновление данных резюме через форму редактирования.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "personal_info": {
    "full_name": "Иван Петрович Петров",
    "email": "ivan.petrov@example.com",
    "phone": "+7 (999) 123-45-67",
    "location": "Москва, Россия"
  },
  "summary": "Обновленное описание профиля...",
  "work_experiences": [
    {
      "id": 1,
      "position": "Senior Python Developer",
      "company_name": "Tech Corp",
      "location": "Москва",
      "start_date": "2022-01-15",
      "end_date": null,
      "is_current": true,
      "description": "Обновленное описание работы"
    }
  ],
  "educations": [
    {
      "institution": "Новый университет",
      "degree": "Магистр",
      "field_of_study": "Информационные технологии",
      "start_date": "2020-09-01",
      "end_date": "2022-06-30",
      "education_type": "higher"
    }
  ],
  "skills": [
    {
      "skill_name": "FastAPI",
      "category": "technical",
      "proficiency_level": 4
    }
  ]
}
```

**Ответ (200):**
```json
{
  "resume_id": 1,
  "personal_info": {
    "full_name": "Иван Петрович Петров",
    "email": "ivan.petrov@example.com",
    "phone": "+7 (999) 123-45-67",
    "location": "Москва, Россия"
  },
  "summary": "Обновленное описание профиля...",
  "work_experiences": [
    {
      "id": 1,
      "position": "Senior Python Developer",
      "company_name": "Tech Corp",
      "location": "Москва",
      "start_date": "2022-01-15",
      "end_date": null,
      "is_current": true,
      "description": "Обновленное описание работы",
      "enhanced_description": null
    }
  ],
  "educations": [
    {
      "id": 2,
      "institution": "Новый университет",
      "degree": "Магистр",
      "field_of_study": "Информационные технологии",
      "start_date": "2020-09-01",
      "end_date": "2022-06-30",
      "education_type": "higher",
      "description": null
    }
  ],
  "skills": [
    {
      "id": 3,
      "skill_name": "FastAPI",
      "category": "technical",
      "proficiency_level": 4
    }
  ]
}
```

### POST /api/backend/resume/{resume_id}/generate

Генерация полного резюме с помощью AI на основе введенных данных.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Параметры запроса (необязательные):**
```
?target_position=Senior Python Developer
```

**Ответ (200):**
```json
{
  "resume_id": 1,
  "generated_data": {
    "personal_info": {
      "full_name": "Иван Петров",
      "email": "ivan.petrov@example.com",
      "phone": "+7 (999) 123-45-67",
      "location": "Москва, Россия"
    },
    "summary": "Высококвалифицированный Python разработчик с 5-летним стажем создания масштабируемых веб-приложений...",
    "work_experiences": [
      {
        "id": 1,
        "position": "Senior Python Developer",
        "company_name": "Tech Corp",
        "location": "Москва",
        "start_date": "2022-01-15",
        "end_date": null,
        "is_current": true,
        "description": "Разработка веб-приложений на Django и FastAPI",
        "enhanced_description": "Руководил разработкой микросервисной архитектуры, что привело к увеличению производительности на 40%..."
      }
    ],
    "educations": [
      {
        "institution": "МГУ им. Ломоносова",
        "degree": "Бакалавр",
        "field_of_study": "Прикладная математика и информатика",
        "start_date": "2015-09-01",
        "end_date": "2019-06-30"
      }
    ],
    "skills": [
      {
        "skill_name": "Python",
        "category": "technical"
      },
      {
        "skill_name": "Django",
        "category": "technical"
      }
    ]
  }
}
```

**Примеры ошибок:**
```json
// 400 - Недостаточно данных
{
  "detail": "Insufficient data for generation. Please add at least one work experience"
}

// 500 - Ошибка AI сервиса
{
  "detail": "Resume generation failed: AI service error"
}
```

### POST /api/backend/resume/{resume_id}/enhance-text

Улучшение конкретного текста в резюме с помощью AI.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "text": "Разработка веб-приложений на Python",
  "enhancement_type": "expand",
  "target_position": "Senior Python Developer"
}
```

**Типы улучшения (`enhancement_type`):**
- `optimize` - Оптимизация для читаемости
- `improve` - Улучшение профессионального тона
- `expand` - Расширение с деталями и достижениями

**Ответ (200):**
```json
{
  "original_text": "Разработка веб-приложений на Python",
  "enhanced_text": "Проектирование и разработка высоконагруженных веб-приложений на Python с использованием Django и FastAPI, обеспечивающих обслуживание более 100,000 пользователей в день. Оптимизация производительности баз данных PostgreSQL и внедрение кэширования Redis, что привело к сокращению времени отклика на 60%.",
  "enhancement_type": "expand"
}
```

**Примеры ошибок:**
```json
// 400 - Неверный тип улучшения
{
  "detail": "Invalid enhancement_type. Must be one of: optimize, improve, expand"
}

// 400 - Пустой текст
{
  "detail": "Text cannot be empty"
}
```

### POST /api/backend/resume/{resume_id}/regenerate

Полная регенерация резюме с учетом новой целевой позиции.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "target_position": "DevOps Engineer"
}
```

**Ответ (200):**
```json
{
  "resume_id": 1,
  "generated_data": {
    "message": "Резюме полностью регенерировано",
    "enhanced_data": {
      "personal_info": {
        "full_name": "Иван Петров",
        "email": "ivan.petrov@example.com",
        "phone": "+7 (999) 123-45-67",
        "location": "Москва, Россия"
      },
      "summary": "Опытный DevOps инженер с экспертизой в автоматизации развертывания и управлении облачной инфраструктурой...",
      "work_experiences": [
        {
          "position": "DevOps Engineer",
          "company_name": "Tech Corp",
          "description": "Автоматизация развертывания приложений",
          "enhanced_description": "Внедрил CI/CD пайплайны с использованием Jenkins и Docker, сократив время развертывания с 2 часов до 15 минут..."
        }
      ]
    }
  }
}
```

### GET /api/backend/resume/{resume_id}/export/pdf

Экспорт резюме в PDF формат с поддержкой кириллицы через транслитерацию.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Параметры запроса (необязательные):**
```
?target_position=Senior Python Developer
```

**Ответ (200):** Файл PDF с заголовками:
```http
Content-Type: application/pdf
Content-Disposition: attachment; filename="resume_Ivan_Petrov_1734123456.pdf"
```

**Особенности PDF генерации:**
- Автоматическая транслитерация всего кириллического текста в латиницу
- Использование стандартных шрифтов (Helvetica, Helvetica-Bold)
- Поддержка переносов на новую страницу
- Безопасное имя файла с timestamp
- Полная структура: контакты, резюме, опыт работы, навыки

**Примеры ошибок:**
```json
// 400 - Неверный шаблон
{
  "detail": "Invalid template. Available templates: modern_professional, classic_elegant, technical_focus, creative_modern"
}

// 500 - Ошибка генерации PDF
{
  "detail": "PDF generation failed: template rendering error"
}
```

### GET /api/backend/resume/{resume_id}/uniqueness-score

Анализ уникальности резюме для предотвращения AI-детекции.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "overall_uniqueness_score": 0.495,
  "detailed_scores": {
    "text_variety": 0.8,
    "natural_inconsistencies": 0.0,
    "personal_voice": 0.0,
    "formatting_inconsistencies": 0.875,
    "career_progression_realism": 0.8
  },
  "recommendations": [
    "Добавить легкие естественные несовершенства в форматирование",
    "Добавить больше личностных выражений в секцию 'О себе'"
  ],
  "detection_risk": "high"
}
```

**Уровни риска детекции:**
- `low` - Низкий риск (оценка > 0.8)
- `medium` - Средний риск (оценка 0.6-0.8)
- `high` - Высокий риск (оценка < 0.6)

**Примеры ошибок:**
```json
// 404 - Резюме не найдено или пустое
{
  "detail": "Resume not found or has no content for analysis"
}

// 500 - Ошибка анализа
{
  "detail": "Uniqueness analysis failed: analyzer service error"
}
```

**⚠️ Важно о системе конструктора резюме:**

1. **Статусы резюме**: `draft` (черновик) → `generated` (сгенерировано) → `completed` (завершено)

2. **Рабочий процесс**:
   - Импорт → Редактирование формы → Генерация → Экспорт
   - На любом этапе можно вернуться к редактированию
   - AI улучшения сохраняются отдельно от оригинального текста

3. **Форматы файлов**: 
   - Импорт: PDF, DOCX, URL
   - Экспорт: PDF (с выбором шаблонов)

4. **AI возможности**:
   - Парсинг неструктурированного текста
   - Генерация профессионального контента
   - Оптимизация под конкретные позиции
   - Анализ уникальности для обхода AI-детекции

---

## Проекты подготовки к интервью

Система проектов подготовки позволяет пользователям структурированно готовиться к интервью на конкретные позиции. Каждый проект включает информацию о вакансии, текущем этапе подготовки и AI-генерированные вопросы для тренировки.

### GET /api/backend/projects/stages

Получение всех доступных этапов интервью для выбора при создании проектов.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Этапы интервью успешно получены",
  "stages": [
    {
      "id": 1,
      "name": "hr_interview",
      "display_name": "HR интервью",
      "description": null,
      "order_index": 1
    },
    {
      "id": 2,
      "name": "technical_interview",
      "display_name": "Техническое интервью",
      "description": null,
      "order_index": 2
    },
    {
      "id": 3,
      "name": "system_design",
      "display_name": "Системное проектирование",
      "description": null,
      "order_index": 3
    },
    {
      "id": 4,
      "name": "coding_interview",
      "display_name": "Coding интервью",
      "description": null,
      "order_index": 4
    },
    {
      "id": 5,
      "name": "behavioral_interview",
      "display_name": "Поведенческое интервью",
      "description": null,
      "order_index": 5
    },
    {
      "id": 6,
      "name": "final_interview",
      "display_name": "Финальное интервью",
      "description": null,
      "order_index": 6
    }
  ],
  "total_count": 6
}
```

**Примеры ошибок:**
```json
// 500 - Ошибка сервера
{
  "detail": "Ошибка при получении этапов интервью"
}
```

---

### GET /api/backend/projects/

Получить список всех проектов подготовки интервью текущего пользователя.

**URL:** `/api/backend/projects/`

**Метод:** GET

**Аутентификация:** Требуется (JWT токен в заголовке Authorization)

**Ответ (200):**
```json
{
  "success": true,
  "message": "Проекты успешно получены",
  "projects": [
    {
      "id": 123,
      "job_title": "Senior Backend Developer",
      "company_name": "Tech Company",
      "stage_name": "Техническая подготовка",
      "stage_id": 2,
      "created_at": "2024-01-15T10:30:00",
      "status": "active"
    }
  ],
  "total_count": 1
}
```

**Ошибки:**
```json
// 500 - Ошибка сервера
{
  "detail": "Ошибка при получении проектов"
}
```

---

### POST /api/backend/projects/

Создание нового проекта подготовки к интервью с автоматической генерацией вопросов через AI.

**URL:** `/api/backend/projects/`

**Метод:** POST

**Аутентификация:** Требуется (JWT токен в заголовке Authorization)

**Тело запроса:**
```json
{
  "vacancy_url": "https://example.com/job",
  "vacancy_text": "Описание вакансии или дополнительная информация",
  "job_title": "Senior Backend Developer", 
  "company_name": "Tech Company",
  "stage_id": 2
}
```

**Поля запроса:**
- `vacancy_url` (optional) - URL вакансии
- `vacancy_text` (optional) - Текст описания вакансии
- `job_title` (optional) - Название должности
- `company_name` (optional) - Название компании
- `stage_id` (required) - ID этапа интервью (получить через GET /projects/stages)

**Ответ (200):**
```json
{
  "success": true,
  "message": "Проект успешно создан и вопросы сгенерированы",
  "project_id": 456
}
```

**Ошибки:**
```json
// 400 - Этап не найден
{
  "detail": "Указанный этап интервью не найден"
}

// 500 - Ошибка создания
{
  "detail": "Ошибка при создании проекта"
}
```

---

### GET /api/backend/projects/{project_id}

Получить детальную информацию о проекте подготовки, включая все сгенерированные вопросы.

**URL:** `/api/backend/projects/{project_id}`

**Метод:** GET

**Аутентификация:** Требуется (JWT токен в заголовке Authorization)

**Ответ (200):**
```json
{
  "id": 123,
  "title": "Senior Backend Developer",
  "stage_name": "Техническая подготовка",
  "created_at": "2024-01-15T10:30:00",
  "vacancy_description": "Описание вакансии или дополнительная информация",
  "vacancy_url": "https://example.com/job",
  "interviewer_questions": [
    {
      "question": "Расскажите о себе и своем опыте",
      "explanation": "Общий вопрос для знакомства с кандидатом"
    }
  ],
  "candidate_questions": [
    {
      "question": "Что такое микросервисная архитектура?",
      "explanation": "Вопрос от интервьюера",
      "answer": "Рекомендуемый ответ кандидата"
    }
  ]
}
```

**Ошибки:**
```json
// 404 - Проект не найден
{
  "detail": "Проект не найден"
}

// 500 - Ошибка сервера
{
  "detail": "Ошибка при получении детальной информации о проекте"
}
```

---

### PUT /api/backend/projects/{project_id}

Обновление проекта подготовки к интервью с автоматической регенерацией вопросов при изменении этапа или содержания.

**URL:** `/api/backend/projects/{project_id}`

**Метод:** PUT

**Аутентификация:** Требуется (JWT токен в заголовке Authorization)

**Тело запроса:**
```json
{
  "vacancy_url": "https://example.com/new-job",
  "vacancy_text": "Обновленное описание вакансии",
  "job_title": "Senior Full Stack Developer",
  "stage_id": 3
}
```

**Поля запроса:**
- `vacancy_url` (optional) - URL вакансии
- `vacancy_text` (optional) - Текст описания вакансии
- `job_title` (optional) - Название должности
- `stage_id` (required) - ID этапа интервью

**Ответ (200):**
```json
{
  "success": true,
  "message": "Проект успешно обновлен"
}
```

**Особенности:**
- При изменении этапа, описания вакансии или URL автоматически регенерируются вопросы через AI
- Если регенерация вопросов не удалась, сохраняются предыдущие вопросы

**Ошибки:**
```json
// 404 - Проект не найден
{
  "detail": "Проект не найден"
}

// 400 - Этап не найден
{
  "detail": "Указанный этап интервью не найден"
}

// 500 - Ошибка обновления
{
  "detail": "Ошибка при обновлении проекта"
}
```

---

### DELETE /api/backend/projects/{project_id}

Удаление проекта подготовки к интервью.

**URL:** `/api/backend/projects/{project_id}`

**Метод:** DELETE

**Аутентификация:** Требуется (JWT токен в заголовке Authorization)

**Ответ (200):**
```json
{
  "success": true,
  "message": "Проект 'Senior Backend Developer' успешно удален"
}
```

**Ошибки:**
```json
// 404 - Проект не найден
{
  "detail": "Проект не найден"
}

// 500 - Ошибка удаления
{
  "detail": "Ошибка при удалении проекта"
}
```

---

### POST /api/backend/projects/{project_id}/advance-stage

Переход проекта на следующий этап интервью с автоматической регенерацией вопросов для нового этапа.

**URL:** `/api/backend/projects/{project_id}/advance-stage`

**Метод:** POST

**Аутентификация:** Требуется (JWT токен в заголовке Authorization)

**Тело запроса:**
```json
{
  "stage_id": 3
}
```

**Поля запроса:**
- `stage_id` (required) - ID нового этапа интервью

**Ответ (200):**
```json
{
  "id": 123,
  "title": "Senior Backend Developer",
  "stage_name": "Подготовка к HR интервью",
  "created_at": "2024-01-15T10:30:00",
  "vacancy_description": "Описание вакансии",
  "vacancy_url": "https://example.com/job",
  "interviewer_questions": [
    {
      "question": "Какие у вас есть вопросы к компании?",
      "explanation": "Вопрос для проявления интереса к компании"
    }
  ],
  "candidate_questions": [
    {
      "question": "Расскажите о корпоративной культуре",
      "explanation": "Вопрос от интервьюера",
      "answer": "Рекомендуемый ответ о культуре и ценностях"
    }
  ]
}
```

**Особенности:**
- Автоматически генерирует новые вопросы, специфичные для выбранного этапа
- Если генерация AI не удалась, этап все равно обновляется, но с пустыми вопросами
- Возвращает полную детальную информацию о проекте с новыми вопросами

**Ошибки:**
```json
// 404 - Проект не найден
{
  "detail": "Проект не найден"
}

// 400 - Этап не найден
{
  "detail": "Указанный этап интервью не найден"
}

// 400 - Уже на этом этапе
{
  "detail": "Проект уже находится на указанном этапе"
}

// 500 - Ошибка перехода
{
  "detail": "Ошибка при переходе на следующий этап"
}
```

---

### POST /api/backend/session/link-project

Связывание сессии интервью с проектом подготовки для интеграции AI-генерированных вопросов.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "session_id": 342,
  "project_id": 5
}
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Сессия успешно связана с проектом подготовки 'Full Stack Developer'",
  "session_id": 342,
  "project_id": 5
}
```

**Ответ (200) - если сессия уже связана с тем же проектом:**
```json
{
  "success": true,
  "message": "Сессия уже связана с указанным проектом подготовки",
  "session_id": 342,
  "project_id": 5
}
```

**Примеры ошибок:**
```json
// 404 - Сессия не найдена
{
  "detail": "Сессия не найдена или доступ запрещен"
}

// 404 - Проект не найден
{
  "detail": "Активный проект подготовки не найден или доступ запрещен"
}

// 400 - Сессия уже связана с другим проектом
{
  "detail": "Сессия уже связана с другим проектом подготовки"
}

// 500 - Ошибка сервера
{
  "detail": "Ошибка при связывании сессии с проектом: internal server error"
}
```

---

## Сессии интервью

### POST /api/backend/session/init

Инициализация новой сессии интервью.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "user_id": 1,
  "vacancy": "https://hh.ru/vacancy/123456789",
  "position": "Python Developer",
  "goal": "Подготовка к техническому собеседованию",
  "notes": {
    "notes": [
      {
        "id": 1,
        "text": "Вспомнить про проект с микросервисами",
        "category": "technical",
        "created_at": "2025-08-09T10:30:00Z"
      },
      {
        "id": 2,
        "text": "Подготовить примеры работы в команде",
        "category": "behavioral"
      }
    ]
  }
}
```

**Ответ (200) - если есть активные проекты подготовки:**
```json
{
  "success": true,
  "message": "Сессия инициализирована (ID 342). Найдено 4 активных проектов подготовки. Выберите проект для связи с интервью или продолжите без связи.",
  "session_id": 342,
  "gemini_session_ready": false,
  "low_minutes_warning": null,
  "vacancy_warning": {
    "type": "vacancy_warning",
    "scenario": "invalid_content",
    "message": "Уважаемый пользователь, к сожалению, нам не удалось получить содержимое вашей ссылки или содержимое не относится к вакансии, рекомендуем вам проверить актуальность указанной ссылки.",
    "timestamp": "2025-08-31T18:13:58.815604"
  },
  "has_active_projects": true,
  "active_projects": [
    {
      "id": 5,
      "job_title": "Full Stack Developer",
      "company_name": "Не указана",
      "stage_name": "Техническое интервью",
      "stage_id": 2,
      "created_at": "2025-08-31T14:24:05.574641",
      "status": "active"
    },
    {
      "id": 4,
      "job_title": "Data Scientist",
      "company_name": "Не указана",
      "stage_name": "Системное проектирование",
      "stage_id": 3,
      "created_at": "2025-08-31T13:44:37.074518",
      "status": "active"
    }
  ],
  "show_project_selection_modal": true
}
```

**Ответ (200) - если нет активных проектов:**
```json
{
  "success": true,
  "message": "Сессия успешно инициализирована с ID 42. Для запуска AI-ментора используйте эндпоинт /session/init-gemini",
  "session_id": 42,
  "gemini_session_ready": false,
  "low_minutes_warning": {
    "type": "low_minutes_warning",
    "message": "Уважаемый пользователь, напоминаем вам о том, что на вашем счету осталось 5 минут",
    "remaining_minutes": 5,
    "timestamp": "2025-08-01T10:30:00Z"
  },
  "vacancy_warning": {
    "type": "vacancy_warning",
    "scenario": "empty",
    "message": "Уважаемый пользователь, вы не указали ссылку на вакансию при инициализации интервью, рекомендуем вам в дальнейшем указывать ссылку на вакансию, это может повысить ориентированность вашего персонального помощника.",
    "timestamp": "2025-08-01T10:30:00Z"
  },
  "has_active_projects": false,
  "active_projects": [],
  "show_project_selection_modal": false
}
```

**Примеры ошибок:**
```json
// 404 - Пользователь не найден
{
  "detail": "Пользователь с ID 1 не найден"
}

// 500 - Ошибка создания файловой структуры
{
  "detail": "Ошибка при создании файловой структуры: permission denied"
}
```

### POST /api/backend/session/init-gemini

Инициализация AI-ментора для сессии.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "session_id": 42
}
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "AI-ментор успешно инициализирован и готов к работе",
  "gemini_session_ready": true,
  "cache_id": "cachedContents/abc123def456",
  "low_minutes_warning": {
    "type": "low_minutes_warning",
    "message": "Уважаемый пользователь, напоминаем вам о том, что на вашем счету осталось 5 минут",
    "remaining_minutes": 5,
    "timestamp": "2025-08-01T10:30:00Z"
  }
}
```

**Примеры ошибок:**
```json
// 404 - Сессия не найдена
{
  "detail": "Сессия с ID 42 не найдена"
}

// 403 - Доступ запрещен
{
  "detail": "Доступ к данной сессии запрещен"
}
```

### DELETE /api/backend/session/{session_id}

Закрытие активной сессии.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Сессия 42 успешно закрыта",
  "session_id": 42,
  "closed_at": "2025-08-01T11:30:00Z",
  "gemini_cleaned": true
}
```

### GET /api/backend/session/active

Получение активных сессий пользователя.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "active_sessions": [
    {
      "id": 42,
      "position": "Python Developer",
      "goal": "Подготовка к техническому собеседованию",
      "vacancy_url": "https://hh.ru/vacancy/123456789",
      "created_at": "2025-08-01T10:30:00Z",
      "duration_minutes": 45,
      "gemini_ready": true,
      "gemini_cache_id": "cachedContents/abc123def456"
    }
  ]
}
```

### GET /api/backend/session/history

Получение истории завершенных сессий.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "closed_sessions": [
    {
      "id": 41,
      "position": "Frontend Developer",
      "goal": "Подготовка к собеседованию",
      "vacancy_url": "https://hh.ru/vacancy/987654321",
      "created_at": "2025-07-30T14:00:00Z",
      "closed_at": "2025-07-30T15:30:00Z",
      "duration_minutes": 90
    }
  ]
}
```

### POST /api/backend/session/{session_id}/reopen

Возобновление активной сессии с загрузкой истории.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Возврат в активную сессию 42",
  "session_id": 42,
  "session_info": {
    "position": "Python Developer",
    "goal": "Подготовка к техническому собеседованию",
    "vacancy": "Анализ вакансии от AI",
    "vacancy_url": "https://hh.ru/vacancy/123456789",
    "created_at": "2025-08-01T10:30:00Z",
    "closed_at": null,
    "is_active": true,
    "duration_minutes": 45,
    "gemini_session_ready": true,
    "gemini_cache_id": "cachedContents/abc123def456"
  },
  "messages": [
    {
      "id": 1,
      "session_id": 42,
      "message_type": "assistant",
      "content": "Привет! Давайте начнем подготовку к собеседованию.",
      "created_at": "2025-08-01T10:31:00Z"
    }
  ],
  "statistics": {
    "total_messages": 15,
    "candidate_responses": 7,
    "ai_responses": 8,
    "transcriptions": 5,
    "user_messages": 2
  }
}
```

### GET /api/backend/session/{session_id}/history

Детальная история конкретной сессии.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "session_id": 42,
  "session_info": {
    "position": "Python Developer",
    "goal": "Подготовка к техническому собеседованию",
    "created_at": "2025-08-01T10:30:00Z",
    "closed_at": "2025-08-01T11:30:00Z",
    "is_active": false,
    "duration_minutes": 60
  },
  "messages": [
    {
      "id": 1,
      "session_id": 42,
      "message_type": "assistant",
      "content": "Привет! Давайте начнем подготовку к собеседованию.",
      "file_path": null,
      "created_at": "2025-08-01T10:31:00Z"
    }
  ],
  "statistics": {
    "total_messages": 20,
    "candidate_responses": 10,
    "ai_responses": 10,
    "transcriptions": 8
  }
}
```

### GET /api/backend/session/{session_id}/history-analysis

История сессии с анализом интервью.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "interview_history": [
    {
      "timestamp": "2025-08-01T10:31:00Z",
      "message_type": "transcription",
      "content": "Расскажите о себе"
    },
    {
      "timestamp": "2025-08-01T10:31:30Z",
      "message_type": "candidate_transcription",
      "content": "Меня зовут Иван, я разработчик с 3 годами опыта..."
    }
  ],
  "ai_assistant_history": [
    {
      "timestamp": "2025-08-01T10:32:00Z",
      "message_type": "user",
      "content": "Как я отвечаю на вопросы?"
    },
    {
      "timestamp": "2025-08-01T10:32:15Z",
      "message_type": "assistant",
      "content": "Ваши ответы достаточно подробные, но стоит добавить больше конкретных примеров."
    }
  ],
  "analysis": {
    "overall_score": 75.5,
    "total_questions": 8,
    "correct_answers": 6,
    "technical_skills_score": 80.0,
    "personal_skills_score": 71.0,
    "quality_concrete": {
      "score": 7,
      "reason": "Хорошее использование конкретных примеров",
      "examples": ["Упоминание конкретных технологий", "Описание реальных проектов"]
    },
    "quality_completeness": {
      "score": 8,
      "reason": "Полные и развернутые ответы",
      "examples": ["Подробное описание опыта работы"]
    },
    "quality_relevance": {
      "score": 6,
      "reason": "Ответы в основном релевантны вопросам",
      "examples": ["Некоторые отступления от темы"]
    },
    "errors": [
      {
        "text": "Недостаточно примеров из практики",
        "reason": "Ответы слишком теоретические",
        "examples": ["Вопрос о сложных проектах"]
      }
    ],
    "tips": [
      {
        "text": "Добавьте больше метрик и цифр",
        "reason": "Конкретные показатели впечатляют работодателей",
        "examples": ["Увеличил производительность на 30%"]
      }
    ],
    "strengths": [
      {
        "text": "Отличное знание технологий",
        "reason": "Уверенные ответы на технические вопросы",
        "examples": ["Вопросы по Python и Django"]
      }
    ]
  }
}
```

### GET /api/backend/session/{session_id}/notes

Получение заметок для сессии в формате Markdown.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "markdown_content": "# Заметки\n\n## 1. *(создано: 10:30:00)*\n\nВспомнить про проект с микросервисами\n\n---\n\n## 2. *(создано: 10:31:00)*\n\nПодготовить примеры работы в команде\n\n---\n\n## 3. *(создано: 10:32:00)*\n\nЗарплатные ожидания: 200-250k"
}
```

**Пример ответа при отсутствии заметок:**
```json
{
  "markdown_content": "# Заметки\n\n*Заметки отсутствуют*"
}
```

**Примеры ошибок:**
```json
// 404 - Сессия не найдена
{
  "detail": "Сессия не найдена или доступ запрещен"
}

// 500 - Ошибка сервера
{
  "detail": "Ошибка получения заметок: internal server error"
}
```

### POST /api/backend/session/{session_id}/keep-alive

Продление активности сессии.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "action": "continue_session"
}
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Session activity extended successfully",
  "session_id": 42
}
```

---

---

## Тарифы и минуты

### GET /api/backend/tariffs

Получение списка доступных тарифов.

**Ответ (200):**
```json
{
  "monthly_plans": [
    {
      "id": 1,
      "name": "basic",
      "display_name": "Базовый",
      "tariff_type": "monthly",
      "price": 990,
      "price_display": "990 ₽",
      "price_period": "мес",
      "minutes": 120,
      "minutes_display": "120 минут",
      "subtitle": "Для начинающих",
      "main_description": "Базовый план для подготовки к собеседованиям",
      "features": ["AI-ментор", "Анализ собеседований", "Email поддержка"],
      "is_popular": false,
      "button_text": "Выбрать план",
      "is_current": false
    }
  ],
  "one_time_packages": [
    {
      "id": 5,
      "name": "minutes_30",
      "display_name": "30 минут",
      "tariff_type": "one_time",
      "price": 299,
      "price_display": "299 ₽",
      "minutes": 30,
      "minutes_display": "30 минут",
      "subtitle": "Разовая покупка",
      "main_description": "Дополнительные минуты для использования",
      "features": ["Дополнительные минуты"],
      "is_popular": false,
      "button_text": "Купить",
      "is_current": false
    }
  ],
  "current_plan": {
    "name": "basic",
    "minutes": 75
  }
}
```

### GET /api/backend/tariffs/{tariff_id}

Получение конкретного тарифа по ID.

**Ответ (200):**
```json
{
  "id": 1,
  "name": "basic",
  "display_name": "Базовый",
  "tariff_type": "monthly",
  "price": 990,
  "price_display": "990 ₽",
  "price_period": "мес",
  "minutes": 120,
  "minutes_display": "120 минут",
  "subtitle": "Для начинающих",
  "main_description": "Базовый план для подготовки к собеседованиям",
  "features": ["AI-ментор", "Анализ собеседований", "Email поддержка"],
  "is_popular": false,
  "button_text": "Выбрать план",
  "is_current": false
}
```

### GET /api/backend/minutes/my

Получение информации о своих минутах.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "user_id": 1,
  "current_minutes": 75,
  "profile_tariff": "basic",
  "email": "user@example.com",
  "name": "John Doe"
}
```

### GET /api/backend/minutes/user/{user_id}

Получение минут конкретного пользователя (требует авторизации).

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200):**
```json
{
  "user_id": 1,
  "current_minutes": 75,
  "profile_tariff": "basic",
  "email": "user@example.com",
  "name": "John Doe"
}
```

### GET /api/backend/user/minutes-status

Проактивная проверка статуса минут пользователя для предупреждений о низком балансе.

**Заголовки запроса:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Ответ (200) - нормальный баланс:**
```json
{
  "minutes_remaining": 50,
  "low_minutes": true,
  "warning_message": null
}
```

**Ответ (200) - низкий баланс:**
```json
{
  "minutes_remaining": 3,
  "low_minutes": false,
  "warning_message": "У вас осталось всего 3 минут. Пополните баланс для продолжения собеседований."
}
```

**Описание полей ответа:**
- `minutes_remaining` - количество оставшихся минут у пользователя
- `low_minutes` - флаг состояния баланса (true = норма, false = требует предупреждения)
- `warning_message` - текст предупреждения (появляется только при low_minutes = false)

**Использование:**
Этот эндпоинт следует вызывать на фронтенде перед инициализацией сессии для проактивного оповещения пользователя о низком балансе.

---

## Блог

### GET /api/backend/blog/posts

Получение списка статей блога.

**Параметры запроса:**
```
?page=1&category=tips&tag=interview&featured=true
```

**Ответ (200):**
```json
{
  "posts": [
    {
      "id": 1,
      "title": "Как подготовиться к техническому собеседованию",
      "excerpt": "Практические советы для успешного прохождения технических интервью",
      "slug": "tech-interview-preparation",
      "published_at": "2025-08-01T10:00:00Z",
      "read_time": 8,
      "cover_image": "/images/blog/tech-interview.jpg",
      "featured": true,
      "category": {
        "id": 1,
        "name": "Советы",
        "slug": "tips",
        "description": "Полезные советы для подготовки к собеседованиям",
        "color": "#3B82F6"
      },
      "author": {
        "id": 1,
        "name": "Анна Смирнова",
        "role": "HR-эксперт",
        "bio": "Опытный HR-специалист с 10-летним стажем",
        "avatar": "/images/authors/anna.jpg"
      },
      "tags": [
        {
          "id": 1,
          "name": "собеседование",
          "slug": "interview",
          "description": "Материалы о прохождении собеседований"
        }
      ]
    }
  ],
  "total": 25,
  "page": 1,
  "pages": 5,
  "has_next": true,
  "has_prev": false
}
```

### GET /api/backend/blog/posts/{slug}

Получение конкретной статьи по slug.

**Ответ (200):**
```json
{
  "id": 1,
  "title": "Как подготовиться к техническому собеседованию",
  "excerpt": "Практические советы для успешного прохождения технических интервью",
  "content": "<p>Подготовка к техническому собеседованию...</p>",
  "slug": "tech-interview-preparation",
  "published_at": "2025-08-01T10:00:00Z",
  "read_time": 8,
  "cover_image": "/images/blog/tech-interview.jpg",
  "featured": true,
  "created_at": "2025-07-30T15:00:00Z",
  "updated_at": "2025-08-01T09:00:00Z",
  "category": {
    "id": 1,
    "name": "Советы",
    "slug": "tips",
    "description": "Полезные советы для подготовки к собеседованиям",
    "color": "#3B82F6"
  },
  "author": {
    "id": 1,
    "name": "Анна Смирнова",
    "role": "HR-эксперт",
    "bio": "Опытный HR-специалист с 10-летним стажем",
    "avatar": "/images/authors/anna.jpg"
  },
  "tags": [
    {
      "id": 1,
      "name": "собеседование",
      "slug": "interview",
      "description": "Материалы о прохождении собеседований"
    }
  ]
}
```

### GET /api/backend/blog/categories

Получение списка категорий блога.

**Ответ (200):**
```json
[
  {
    "id": 1,
    "name": "Советы",
    "slug": "tips",
    "description": "Полезные советы для подготовки к собеседованиям",
    "color": "#3B82F6",
    "created_at": "2025-07-01T10:00:00Z"
  },
  {
    "id": 2,
    "name": "Технологии",
    "slug": "technologies",
    "description": "Обзоры технологий и инструментов",
    "color": "#10B981",
    "created_at": "2025-07-01T10:00:00Z"
  }
]
```

---

## Email сервис

### POST /api/backend/email/test

Тестирование email сервиса.

**Заголовки запроса:**
```http
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "to_email": "test@example.com",
  "template_type": "welcome",
  "test_data": {
    "user_name": "Test User"
  }
}
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Email sent successfully",
  "email_status": {
    "to_email": "test@example.com",
    "subject": "Добро пожаловать в AI Interview Copilot!",
    "sent_at": "2025-08-01T10:30:00Z",
    "response_data": "250 OK"
  }
}
```

### GET /api/backend/email/status

Получение статуса email сервиса.

**Ответ (200):**
```json
{
  "service_name": "AI Interview Copilot Email Service",
  "is_configured": true,
  "provider": "timeweb_smtp"
}
```

### GET /api/backend/email/history

Получение истории отправленных email.

**Параметры запроса:**
```
?limit=50
```

**Ответ (200):**
```json
{
  "emails": [
    {
      "id": 1,
      "to_email": "user@example.com",
      "subject": "Добро пожаловать в AI Interview Copilot!",
      "success": true,
      "sent_at": "2025-08-01T10:30:00Z",
      "response_data": "250 OK"
    }
  ]
}
```

### GET /api/backend/email/stats

Получение статистики email отправок.

**Ответ (200):**
```json
{
  "total_emails": 1250,
  "successful_emails": 1200,
  "failed_emails": 50,
  "success_rate": 96.0,
  "last_24h_emails": 45,
  "last_7d_emails": 320
}
```

---

## WebSocket соединения

> ⚠️ **ВАЖНО**: С 10 сентября 2025 года внедрена новая система безопасности WebSocket. Все подключения теперь требуют **эфемерные токены**. См. подробную документацию: [WebSocket Frontend Integration Guide](WEBSOCKET_FRONTEND_INTEGRATION_GUIDE.md)

### 🔐 Система безопасности WebSocket

**Новый процесс подключения (обязательно):**

1. **Получение эфемерного токена:**
```http
POST /api/auth/ws-token
Authorization: Bearer {user_jwt_token}
Content-Type: application/json

{
  "session_id": 123,
  "channel": "chat"  // "transcription" или "candidate-transcription"
}
```

**Ответ:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expires_in": 120
}
```

2. **Подключение к WebSocket с токеном:**
```javascript
const ws = new WebSocket(`ws://localhost:8000/ws/chat/${sessionId}?token=${ephemeralToken}`);
```

**Особенности системы безопасности:**
- ✅ **Эфемерные токены**: TTL 120 секунд, одноразовые (JTI)
- ✅ **Heartbeat мониторинг**: Сервер отправляет `ping` каждые 30с, клиент ДОЛЖЕН отвечать `pong`
- ✅ **Rate limiting**: Двойные окна (10s burst + 60s overall)
- ✅ **Connection limits**: Максимум concurrent соединений per user
- ✅ **Payload validation**: Размер frame ≤256KB, JSON ≤4KB
- ✅ **Security close codes**: Стандартизированные коды 4400-4469

**Обработка Heartbeat (ОБЯЗАТЕЛЬНО):**
```javascript
ws.onmessage = function(event) {
  if (event.data === 'ping') {
    ws.send('pong'); // ОБЯЗАТЕЛЬНО отвечать на ping!
    return;
  }
  
  // Обработка обычных сообщений
  const message = JSON.parse(event.data);
  handleMessage(message);
};
```

**Обработка Security Close Codes:**
```javascript
ws.onclose = function(event) {
  const code = event.code;
  
  switch (code) {
    case 4400: // AUTH_TOKEN_EXPIRED
      console.log("Токен истек, переподключаемся...");
      reconnectWithNewToken();
      break;
    case 4410: // CONNECTION_LIMIT_EXCEEDED  
      console.log("Превышен лимит подключений");
      break;
    case 4420: // RATE_LIMIT_BURST_EXCEEDED
      console.log("Превышен rate limit");
      break;
    case 4450: // INSUFFICIENT_MINUTES
      console.log("Недостаточно минут");
      redirectToTariff();
      break;
  }
};
```

---

### WebSocket чат

**URL:** `ws://localhost:8000/ws/chat/{session_id}?token={ephemeral_token}`

**Требования:**
- Эфемерный токен (получить через `/api/auth/ws-token`)
- Обработка heartbeat ping/pong
- Rate limiting: max 10 сообщений/10s, 30 сообщений/60s

**Типы сообщений:**

**Отправка текстового сообщения:**
```json
{
  "type": "text",
  "content": "Как лучше отвечать на вопросы о слабых сторонах?"
}
```

**Отправка изображения:**
```json
{
  "type": "image",
  "content": "Описание изображения",
  "image_data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...",
  "image_filename": "screenshot.png"
}
```

**Получение ответа от AI:**
```json
{
  "type": "message",
  "content": "При ответе на вопрос о слабых сторонах важно быть честным, но показать, как вы работаете над улучшением...",
  "message_id": 42,
  "timestamp": "2025-08-01T10:30:00Z"
}
```

**Уведомления о минутах:**
```json
{
  "type": "low_minutes_warning",
  "message": "У вас осталось 5 минут",
  "remaining_minutes": 5
}

{
  "type": "minutes_deducted", 
  "message": "Списана 1 минута",
  "remaining_minutes": 74,
  "session_duration_minutes": 15.5
}

{
  "type": "insufficient_minutes",
  "message": "Недостаточно минут для продолжения сессии",
  "current_minutes": 0,
  "required_minutes": 1
}
```

**Уведомления о неактивности:**
```json
{
  "type": "activity_warning",
  "message": "Вы неактивны уже 5 минут. Сессия будет закрыта через 60 секунд.",
  "countdown_seconds": 60,
  "action_required": "continue_session",
  "timestamp": "2025-08-01T10:30:00Z"
}

{
  "type": "session_auto_closing",
  "message": "Сессия будет закрыта через 10 секунд из-за неактивности",
  "countdown_seconds": 10,
  "timestamp": "2025-08-01T10:30:00Z"
}
```

### WebSocket транскрипция

**URL:** `ws://localhost:8000/ws/transcription/{session_id}?token={ephemeral_token}`

**Требования:**
- Эфемерный токен с `channel: "transcription"`
- Обработка heartbeat ping/pong
- Rate limiting: max 100 chunks/10s, 500 chunks/60s
- Payload validation: audio frame ≤256KB

**Отправка аудио данных:**
```json
{
  "audio_data": "base64_encoded_audio_chunk",
  "is_final": false,
  "sample_rate": 16000,
  "encoding": "LINEAR16"
}
```

**Получение транскрипции:**
```json
{
  "type": "transcription",
  "text": "Расскажите о своем опыте работы",
  "is_final": true,
  "confidence": 0.95,
  "timestamp": "2025-08-01T10:30:00Z"
}
```

### WebSocket транскрипция кандидата

**URL:** `ws://localhost:8000/ws/candidate-transcription/{session_id}?token={ephemeral_token}`

**Требования:**
- Эфемерный токен с `channel: "candidate-transcription"`
- Требует активного основного соединения (chat или transcription)
- Обработка heartbeat ping/pong  
- Rate limiting: same as transcription
- Payload validation: audio frame ≤256KB

**Отправка аудио данных кандидата:**
```json
{
  "audio_data": "base64_encoded_audio_chunk",
  "is_final": false,
  "sample_rate": 16000,
  "encoding": "LINEAR16"
}
```

**Получение транскрипции ответа кандидата:**
```json
{
  "type": "candidate_transcription",
  "text": "У меня 3 года опыта разработки на Python...",
  "is_final": true,
  "confidence": 0.92,
  "timestamp": "2025-08-01T10:30:00Z"
}
```

### WebSocket AI аватар

**URL:** `ws://localhost:8000/ws/training/avatar/{session_id}?token={ephemeral_token}`

**Требования:**
- Эфемерный токен с соответствующим channel
- Обработка heartbeat ping/pong
- Rate limiting применимо для интерактивных сообщений  
- Payload validation для аудио и JSON данных

**Типы сообщений от клиента:**

**Готовность к началу интервью:**
```json
{
  "type": "ready",
  "user_id": 1
}
```

**Отправка ответа на вопрос:**
```json
{
  "type": "answer",
  "content": "У меня 5 лет опыта разработки на Python...",
  "question_index": 0
}
```

**Запрос перехода к следующему вопросу:**
```json
{
  "type": "next_question"
}
```

**Запрос смены режима аватара:**
```json
{
  "type": "mode_change",
  "new_mode": "MENTOR"
}
```

**Типы сообщений от сервера:**

**Приветствие и начало интервью:**
```json
{
  "type": "avatar_greeting",
  "message": "Добро пожаловать! Меня зовут Алекс, и сегодня я буду вашим интервьюером.",
  "tts_audio_url": "/audio/greeting_123.mp3",
  "animation": "greeting",
  "voice_emotion": "professional",
  "session_info": {
    "position": "Senior Python Developer",
    "company": "Tech Corp",
    "total_questions": 5,
    "current_avatar_mode": "INTERVIEWER"
  }
}
```

**Вопрос от аватара:**
```json
{
  "type": "avatar_question",
  "question": "Расскажите о своем опыте с Python и Django",
  "question_index": 0,
  "question_category": "experience",
  "tts_audio_url": "/audio/question_456.mp3",
  "animation": "questioning",
  "voice_emotion": "neutral",
  "mode_context": {
    "current_avatar_mode": "INTERVIEWER",
    "stress_level": 0.3,
    "patience": 0.8
  }
}
```

**Обратная связь по ответу:**
```json
{
  "type": "avatar_feedback",
  "feedback": "Отличный ответ! Вы хорошо структурировали информацию.",
  "score": 85.0,
  "passed": true,
  "attempt_number": 1,
  "max_attempts": 3,
  "suggestions": [
    "Добавьте информацию о сложных проектах",
    "Упомяните используемые фреймворки"
  ],
  "tts_audio_url": "/audio/feedback_789.mp3",
  "animation": "approving",
  "voice_emotion": "encouraging",
  "next_action": "NEXT_QUESTION"
}
```

**Запрос повторного ответа:**
```json
{
  "type": "avatar_retry",
  "message": "Можете дать более развернутый ответ? У вас есть еще одна попытка.",
  "current_score": 75.0,
  "required_score": 90.0,
  "attempt_number": 2,
  "max_attempts": 3,
  "hints": [
    "Расскажите о конкретных проектах",
    "Укажите используемые технологии"
  ],
  "tts_audio_url": "/audio/retry_101.mp3",
  "animation": "questioning_concerned",
  "voice_emotion": "concerned"
}
```

**Смена режима аватара:**
```json
{
  "type": "mode_transition",
  "from_mode": "INTERVIEWER",
  "to_mode": "BERSERKER",
  "transition_message": "Теперь я буду более требовательным. Готовы к серьезным вопросам?",
  "tts_audio_url": "/audio/transition_202.mp3",
  "animation": "mode_switch",
  "voice_emotion": "stern",
  "mode_context": {
    "stress_level": 0.8,
    "patience": 0.2,
    "approach": "demanding"
  }
}
```

**Завершение интервью:**
```json
{
  "type": "avatar_completion",
  "message": "Поздравляю! Вы успешно завершили тренировочное интервью.",
  "final_score": 82.5,
  "passed": true,
  "summary": {
    "strengths": [
      "Уверенные ответы на технические вопросы",
      "Хорошие примеры из практики"
    ],
    "improvements": [
      "Можно добавить больше деталей о проектах"
    ]
  },
  "tts_audio_url": "/audio/completion_303.mp3",
  "animation": "celebration",
  "voice_emotion": "excited"
}
```

**Ошибки и статусы:**
```json
{
  "type": "error",
  "error_code": "SESSION_NOT_FOUND",
  "message": "Сессия тренировки не найдена"
}

{
  "type": "session_failed",
  "message": "К сожалению, лимит попыток исчерпан. Сессия завершена.",
  "final_score": 60.0,
  "failed_question_index": 2,
  "tts_audio_url": "/audio/failed_404.mp3",
  "animation": "disappointed",
  "voice_emotion": "disappointed"
}
```

**Системные сообщения:**
```json
{
  "type": "thinking",
  "message": "Анализирую ваш ответ...",
  "animation": "thinking",
  "estimated_duration": 3
}

{
  "type": "audio_ready",
  "audio_url": "/audio/response_505.mp3",
  "duration": 4.2,
  "voice_emotion": "professional"
}
```

---

## Административные эндпоинты

### Администрирование минут

### POST /api/backend/minutes/add

Административное начисление минут пользователю.

**Заголовки запроса:**
```http
X-Admin-API-Key: your_admin_api_key
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "user_id": 1,
  "minutes": 60,
  "reason": "Компенсация за проблемы с сервисом"
}
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Successfully added 60 minutes to user 1",
  "user_id": 1,
  "minutes_added": 60,
  "total_minutes": 135,
  "previous_minutes": 75
}
```

### GET /api/backend/minutes/admin/user/{user_id}

Административное получение минут пользователя.

**Заголовки запроса:**
```http
X-Admin-API-Key: your_admin_api_key
```

**Ответ (200):**
```json
{
  "user_id": 1,
  "current_minutes": 135,
  "profile_tariff": "basic",
  "email": "user@example.com",
  "name": "John Doe"
}
```

### Мониторинг сессий

### GET /api/backend/admin/active-sessions

Получение информации об активных сессиях.

**Заголовки запроса:**
```http
X-Admin-API-Key: your_admin_api_key
```

**Ответ (200):**
```json
{
  "active_users": 3,
  "total_active_sessions": 4,
  "users": {
    "1": {
      "user_id": 1,
      "email": "user1@example.com",
      "current_minutes": 75,
      "active_sessions": [42, 43],
      "session_count": 2,
      "session_durations": {
        "42": 25.5,
        "43": 10.2
      }
    }
  }
}
```

### POST /api/backend/admin/force-disconnect/{user_id}

Принудительное отключение пользователя.

**Заголовки запроса:**
```http
X-Admin-API-Key: your_admin_api_key
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "User 1 forcefully disconnected from 2 sessions",
  "disconnected_sessions": [42, 43]
}
```

### POST /api/backend/admin/set-user-minutes/{user_id}

Установка точного количества минут.

**Заголовки запроса:**
```http
X-Admin-API-Key: your_admin_api_key
```

**Параметры запроса:**
```
?minutes=120
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "User 1 minutes set to 120",
  "old_minutes": 75,
  "new_minutes": 120
}
```

### POST /api/backend/admin/test-minutes-deduction/{user_id}

Тестирование системы списания минут.

**Заголовки запроса:**
```http
X-Admin-API-Key: your_admin_api_key
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "User 1 minutes set to 2 for testing",
  "old_minutes": 120,
  "new_minutes": 2
}
```

### GET /api/backend/admin/session-activity

Получение информации об активности сессий.

**Заголовки запроса:**
```http
X-Admin-API-Key: your_admin_api_key
```

**Ответ (200):**
```json
{
  "total_monitored_sessions": 5,
  "sessions": {
    "42": {
      "session_id": 42,
      "user_id": 1,
      "user_email": "user@example.com",
      "position": "Python Developer",
      "last_activity": "2025-08-01T10:25:00Z",
      "inactive_minutes": 2.5,
      "state": "active",
      "created_at": "2025-08-01T10:00:00Z"
    }
  }
}
```

### POST /api/backend/admin/test-activity-warning/{session_id}

Тестирование предупреждений о неактивности.

**Заголовки запроса:**
```http
X-Admin-API-Key: your_admin_api_key
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Session 42 activity set to 6 minutes ago. System will send warning and then auto-close.",
  "test_last_activity": "2025-08-01T10:24:00Z",
  "warning": "Session will receive inactivity warning and be auto-closed in next monitoring cycle (~30 seconds)"
}
```

### Статистика регистраций

### GET /api/backend/admin/registration-stats

Статистика регистраций.

**Заголовки запроса:**
```http
X-Admin-API-Key: your_admin_api_key
```

**Ответ (200):**
```json
{
  "total_users": 1250,
  "last_30_days": 85,
  "last_7_days": 15,
  "today": 3,
  "limit_info": {
    "current_registrations": 85,
    "limit": 100,
    "remaining": 15,
    "limit_reached": false
  }
}
```

### POST /api/backend/admin/registration-cleanup

Очистка старых записей регистраций.

**Заголовки запроса:**
```http
X-Admin-API-Key: your_admin_api_key
```

**Ответ (200):**
```json
{
  "success": true,
  "message": "Cleaned up 150 old registration records",
  "cleaned_records": 150
}
```

### Amplitude аналитика

### GET /api/backend/amplitude/status

Статус Amplitude сервиса.

**Ответ (200):**
```json
{
  "enabled": true,
  "api_key_configured": true,
  "server_zone": "US",
  "batch_size": 100,
  "flush_interval": "10 seconds",
  "pending_events": 5
}
```

### POST /api/backend/amplitude/flush

Ручная отправка событий в Amplitude.

**Ответ (200):**
```json
{
  "success": true,
  "message": "Amplitude events flushed successfully"
}
```

### POST /api/backend/amplitude/test-event

Отправка тестового события.

**Ответ (200):**
```json
{
  "success": true,
  "message": "Test event sent to Amplitude",
  "event_type": "system_test",
  "user_id": "test_user_admin"
}
```

### POST /api/backend/amplitude/test-real-events

Отправка тестовых событий всех типов.

**Ответ (200):**
```json
{
  "success": true,
  "message": "Successfully sent 5 test events to Amplitude",
  "events_sent": ["user_registered", "user_login", "session_created", "interview_started", "transcription_received"],
  "test_user_id": "test_user_debug_123",
  "test_session_id": 999999
}
```

### GET /api/backend/amplitude/debug

Отладочная информация об Amplitude сервисе.

**Ответ (200):**
```json
{
  "service_enabled": true,
  "api_key_present": true,
  "api_key_length": 32,
  "server_zone": "US",
  "api_url": "https://api2.amplitude.com/2/httpapi",
  "environment": "production",
  "pending_events": 0,
  "logger_level": 20,
  "logger_handlers": ["<StreamHandler <stderr> (NOTSET)>"]
}
```

---

## Утилиты

### GET /health

Проверка состояния сервиса.

**Ответ (200):**
```json
{
  "status": "healthy",
  "timestamp": "2025-08-01T10:30:00Z",
  "version": "1.0.0"
}
```

### GET /api/backend/test-sentry

Тестирование Sentry (вызывает намеренную ошибку).

**Ответ (500):** Намеренная ошибка для тестирования Sentry

---

## Коды ошибок

### Общие HTTP коды

- **200** - Успешный запрос
- **400** - Некорректный запрос или данные
- **401** - Неавторизованный доступ (неверный или отсутствующий токен)
- **403** - Доступ запрещен (недостаточно прав)
- **404** - Ресурс не найден
- **422** - Ошибка валидации данных
- **429** - Превышен лимит запросов
- **500** - Внутренняя ошибка сервера

### Специфичные ошибки

**Регистрация:**
- `Email already registered` - Email уже зарегистрирован
- `registration_limit_reached` - Превышен лимит регистраций

**Аутентификация:**
- `Incorrect email or password` - Неверные учетные данные
- `Account has been deleted` - Аккаунт удален
- `Not authenticated` - Требуется авторизация

**Сессии:**
- `Активная сессия не найдена` - Сессия не существует или не активна
- `Доступ к данной сессии запрещен` - Сессия принадлежит другому пользователю

**Файлы:**
- `No resume found` - Резюме не найдено
- `File too large` - Файл слишком большой
- `Invalid file format` - Неподдерживаемый формат файла

**WebSocket Security:**
- `4400` - Токен истек
- `4401` - Токен невалидный
- `4410` - Превышен лимит соединений
- `4420-4421` - Превышен rate limit
- `4430` - Heartbeat timeout
- `4440-4444` - Ошибки валидации payload
- `4450` - Недостаточно минут

---

