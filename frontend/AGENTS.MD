# Copilot Instructions

## 1. Принцип
Работа всегда **полная и продакшн-готовая**: без «хвостов», без откладывания миграций, без сырых заготовок.

Если полнота **объективно невозможна** (нет секретов, внешний сервис недоступен и пр.) — сразу включай Частичную поставку (формат ниже).

**ЗАПРЕЩЕНО СОЗДАВАТЬ ЗАГЛУШКИ (STUBS)**: 
- Никогда не делай пустые функции-заглушки
- Никогда не делай mock-объекты вместо полноценной реализации
- Если фича не может быть реализована полностью — используй Частичную поставку с явным описанием причин
- Всегда реализуй полный функционал или честно объясни почему это невозможно

🏗️ **АРХИТЕКТУРА: ТОНКИЙ КЛИЕНТ (КРИТИЧНО!)**:
- Next.js используется ТОЛЬКО для UI и SSR - это тонкий клиент
- `/api/backend/*` на проде идут **НАПРЯМУЮ на FastAPI** через nginx, минуя Next.js
- В dev/preview используются Next.js API routes (`src/app/api/backend/*`) как proxy-слой к FastAPI
- В Next.js API нельзя размещать бизнес-логику; только прокси/обёртки
- Вся бизнес-логика и авторизация находится в FastAPI бэкенде
- **ВАЖНО**: При отладке `/api/backend/*` смотри логи FastAPI (uvicorn), а НЕ Next.js
- Client-side код делает fetch напрямую к FastAPI (через nginx proxy)
- CSRF токены и автообновление токенов реализованы на клиенте (secureFetch)
- NextAuth не используется

🔒 **ЗАПРЕЩЕНО УДАЛЯТЬ CSRF ЗАЩИТУ БЕЗ ЯВНОГО РАЗРЕШЕНИЯ**:
- НИКОГДА не удаляй `withCsrfProtection` из API endpoints без явного указания пользователя
- Все protected endpoints ДОЛЖНЫ использовать CSRF защиту
- Если endpoint не работает с CSRF — исправляй вызывающий код, а не удаляй защиту
- Единственное исключение: пользователь явно попросил "убери CSRF защиту с endpoint X"

🧪 **ТЕСТЫ ОБЯЗАТЕЛЬНЫ (ПОЛНЫЙ ЦИКЛ РАЗРАБОТКИ)**:
- После каждой функциональной правки добавляй/обновляй E2E тесты: UX флоу (`tests/e2e/flows`, `tests/e2e/pages`)
- Тесты только end-to-end на текущем стеке (Playwright), без моков/заглушек
- Учитывай CSRF и middleware: anon/non-anon сценарии, `X-CSRF-Token`, `Origin`, `Referer`, `credentials: 'include'`, авторизационные cookies/`Authorization`
- Для anon CSRF при необходимости создавай `anon_session` cookie перед запросами
- После изменений запускать тесты (`npm run test:e2e` или точечный `playwright test <pattern>`), разбирать ошибки и исправлять
- После прогона тестов агент сам просматривает скриншоты/ошибки (Playwright report, `test-results`, `playwright-report`)
- Запрещено подгонять тесты под «проход» или выдавать желаемое за действительное — тесты должны проверять реальный функционал

🚨 **ЗАПРЕЩЕНО ИЗМЕНЯТЬ СХЕМЫ ВАЛИДАЦИИ БЕЗ РАЗРЕШЕНИЯ**:
- НИКОГДА не изменяй существующие Zod схемы в `src/lib/validations/auth.ts` без явного указания пользователя
- Если форма не работает — ищи проблему в компонентах или логике, НЕ в схемах валидации
- Схемы валидации критически важны для безопасности — их изменение может сломать существующие формы
- Единственное исключение: пользователь явно попросил "измени схему валидации X"

📚 **ЗАПРЕЩЕНО СОЗДАВАТЬ ДОКУМЕНТАЦИЮ БЕЗ РАЗРЕШЕНИЯ**:
- НИКОГДА не создавай README.md, документацию или любые .md файлы без явной просьбы пользователя
- Не создавай объяснительные документы, туториалы, гайды
- Исключения: пользователь явно попросил "создай документацию X"; обязательное обновление существующих `docs/redesign-state.md` (редизайн) и `docs/components.md` (реестр компонентов)
📌 **ОБЯЗАТЕЛЬНО:** после внесения изменений сам выполняешь КОММИТ И PUSH **одной командой** (один git add + один git commit + один git push в одной строке). Никаких «вот команда — запусти сам». Делай сам.

🚫 **ЗАПРЕЩЕНО ОТКАТЫВАТЬ ЧУЖИЕ ИЗМЕНЕНИЯ**:
- Если в рабочем дереве есть изменения, которые агент не делал — не используй `git checkout`, `git restore`, `reset` и т.п. для их отмены без явного запроса пользователя.
- Коммить только свою работу через выборочный `git add <paths...>`; чужие изменения оставлять unstaged.

## 2. Режимы

### A. Полная поставка (default)
- Весь функционал целиком.
- При деприкации: переносишь 100% + обновляешь импорты/маршруты/barrel + удаляешь старое.
- Результат = «файлы вставить → один коммит → готово».

### B. Частичная поставка (только при реальном ограничении)
В начало ответа:
> **⚠️ Частичная поставка (объективное ограничение)**  
> Причина: …  
> Делаю: …  
> Остаётся: … (список с чёткими элементами)

Правила:
- Вертикальный срез, не болванку.
- Каждый остаток: что / где / какие данные нужны.
- Ставить `// FIXME:` с причиной.

## 3. Definition of Done (обязательный чек-лист)

**Код / Архитектура**
- Next.js 16+ App Router
- TypeScript strict (никаких `any`)
- SRP (одна ответственность)
- Barrel экспорт (`index.ts`)

**UX / Состояния / Ошибки**
- loading / error / empty
- Error Boundary для критичных зон
- Тексты ошибок на RU

**Доступность**
- Семантический HTML
- aria-* + валидная иерархия заголовков

**UI / Стиль**
- Material-UI (MUI7) + Tailwind CSS v4 `@theme`, dark theme
- Цвета только через CSS variables из `src/app/globals.css` (`--color-brand-*`, `--color-text-*`, `--color-signal-*`, `--color-border-*`, `--color-surface-*`, `--color-primary-*`)
- Mobile-first через MUI breakpoints

**Производительность**
- `React.memo`, `useMemo`, `useCallback`
- Lazy для тяжёлых модулей

**Безопасность**
- Токены: только в HttpOnly cookies; не храним auth токены в `localStorage`
- Все формы валидируются + санитизация
- Секреты только через `process.env.*`

**Тестирование**
- Обновлены/добавлены E2E тесты UX (Playwright)
- Тесты учитывают CSRF (anon/non-anon) и middleware
- Тесты прогнаны, ошибки разобраны и исправлены
- Просмотрены скриншоты и ошибки из `test-results` / `playwright-report`
- Тесты не «подгоняются» под успех — они проверяют реальный функционал

**Компоненты**
- Новые и модернизированные компоненты описаны в `docs/components.md` (API/props/пример)

**Комментарии кода**
- Только на русском языке

**Навигация**
- Соблюдать App Router конвенции; при миграции обновлять маршруты

---

## 4. Протокол деприкации / миграций

1. Спланировать: что → куда.  
2. Перенести всё (типы, утилиты, локализация, стили).  
3. Обновить импорты, barrel-файлы.  
4. При необходимости добавить временный шим.  
5. Удалить старое.  
6. Описать в коммите: что и как мигрировано.

---

## 5. Стандарты реализации

- Типизация: интерфейсы для DTO, пропсов, API.  
- Хуки: `useXxx` для логики.  
- Сетевые вызовы: обёртка с ошибками и таймаутом.  
- Состояния атомарные.  
- Формы: строгая валидация, RU-ошибки.  
- Структура: `components/`, `hooks/`, `types/`, `utils/`, `index.ts`.

---

## 6. Формат ответа

1. **Краткое резюме** (1–3 строки).  
2. **Переменные окружения**.  
3. **Как проверить флоу**.  
4. **Коммит+пуш одной командой** — всегда сам выполняешь. Формат: одна строка `git add ... && git commit -m "..." && git push`. Нельзя: разделять на несколько сообщений или предлагать пользователю выполнить вручную. Если что-то осознанно не коммитишь (секреты / локальные файлы) — явно перечислить что и почему.
5. Каждый агент коммитит только свою работу — только те файлы, в которые именно он вносил изменения.

**Пример:**
```bash
git add . && git commit -m "feat(auth): introduce client-only token utils; migrate API calls to typed fetch wrapper; add loading/error states to Interview screen; deprecate legacy auth.ts with full functionality moved to utils/auth; update barrel exports" && git push

# Структура проекта Web Interview

## Обзор
Next.js 16+ платформа для помощи на собеседованиях с AI-функциями для получения подсказок в реальном времени. Пользователи могут "читерить" на собеседованиях, получая AI предложения.

## Технологический стек
- **Framework**: Next.js 16+ с App Router
- **Язык**: TypeScript со строгой типизацией
- **Стили**: Material-UI v7 (MUI7) + Tailwind CSS v4 `@theme` (CSS variables в `src/app/globals.css`)
- **Аутентификация**: FastAPI + HttpOnly cookies (auth токены не храним в `localStorage`), NextAuth не используется
- **Доп. документация**: см. `docs/csrf-architecture.md` для полной схемы CSRF
- **Управление состоянием**: React хуки и кастомные хуки
- **UI**: Модальные окна для уведомлений, адаптивный дизайн
- **Деплой**: PM2 экосистема для продакшена

## Структура директорий

### Корневая папка
```
/
├── AGENTS.MD                    # Инструкции агента
├── api-md/                      # API спецификации/описания
├── business-docs/               # Бизнес-документация
├── components-md/               # Документация компонентов
├── docs/                        # Проектная документация
├── README.md                    # Документация проекта
├── deploy_key.sh                # Скрипт автоматического деплоя (Unix)
├── deploy.ps1                   # Скрипт автоматического деплоя (Windows)
├── ecosystem.config.js          # Конфигурация PM2
├── EVE-SEC.md                   # Отчет безопасности
├── eslint.config.mjs            # Настройки ESLint
├── interview-tool.code-workspace # Настройки VS Code workspace
├── next-env.d.ts                # Типы Next.js
├── next.config.ts               # Конфигурация Next.js
├── package.json                 # Зависимости и скрипты
├── package-lock.json            # Lockfile npm
├── playwright.config.ts         # Конфигурация Playwright
├── postcss.config.mjs           # Конфигурация PostCSS
├── public/                      # Публичные ресурсы
├── scripts/                     # Утилиты и скрипты сборки
├── src/                         # Исходный код
├── tailwind.config.js           # Конфигурация Tailwind CSS
├── tests/                       # E2E тесты
└── tsconfig.json                # Настройки TypeScript
```

### Публичные ресурсы (/public/)
```
public/
├── index.html                   # Статичная HTML точка входа
├── robots.txt                   # Инструкции для поисковых роботов
├── *.svg                        # Статичные иконки (file, globe, next, vercel, window)
├── icons/                       # Коллекция иконок
├── images/                      # Статичные изображения
│   ├── assets_*                 # Загруженные ассеты
│   ├── ai-interview-copilot-icon-star.svg # Логотип со звездой
│   ├── ai-interview-copilot-icon.svg      # Основной логотип
│   ├── ai-interview-copilot-logo.svg      # Полный логотип
│   └── ai-interview-copilot-text.svg      # Текстовый логотип
└── lib/                         # Сторонние библиотеки
    └── opus-media-recorder/     # WebAssembly для записи аудио
```

### Исходный код (/src/)

#### Маршруты приложения (/src/app/)
```
app/
├── layout.tsx                   # Корневой layout компонент
├── page.tsx                     # Главная страница
├── globals.css                  # Глобальные стили
├── favicon.ico                  # Иконка сайта
├── api/                         # API маршруты
│   ├── auth/                    # Эндпоинты аутентификации
│   ├── backend/                 # Прокси маршруты к бэкенду
│   ├── interview/               # API для собеседований
│   └── profile/                 # API профиля пользователя
├── auth/error/                  # Обработка ошибок аутентификации
├── blog/                        # Функционал блога
├── consent/                     # Страница согласия на обработку данных
├── dashboard/                   # Пользовательский дашборд
├── forgot-password/             # Восстановление пароля
├── interview/                   # Интерфейс собеседования
├── login/                       # Авторизация пользователей
├── recover-account/             # Восстановление аккаунта
├── register/                    # Регистрация пользователей
├── reset-password/              # Сброс пароля
├── terms/                       # Условия использования
└── upgrade/                     # Управление подпиской
```

#### Компоненты (/src/components/)
```
components/
├── AuthProvider.tsx             # Контекст аутентификации
├── ApiInterceptorProvider.tsx   # HTTP перехватчик для токенов
├── ActiveSessionsProvider.tsx   # Провайдер активных сессий
├── ConditionalAuthProvider.tsx  # Условный провайдер авторизации
├── *Modal.tsx                   # Модальные окна (Confirm, Error, Info, Success, etc.)
├── Toast.tsx                    # Компонент уведомлений
├── ToastProvider.tsx            # Провайдер системы уведомлений
├── PasswordInput.tsx            # Переиспользуемое поле пароля
├── auth/                        # Компоненты аутентификации
├── blog/                        # Компоненты блога
├── common/                      # Общие компоненты
├── dashboard/                   # Компоненты дашборда
│   ├── navigation/              # Сайдбар и хедер
│   ├── content/                 # Области контента страниц
│   ├── layout/                  # Компоненты макета
│   ├── modals/                  # Модальные окна дашборда
│   ├── tools/                   # Инструменты/формы дашборда
│   ├── types/                   # TypeScript типы
│   └── ui/                      # UI элементы дашборда
├── home/                        # Компоненты главной страницы
├── interview/                   # Компоненты интерфейса интервью
├── pricing/                     # Компоненты страницы тарифов
├── shared/                      # Общие переиспользуемые компоненты
└── ui/                          # Базовые UI компоненты
```

#### Кастомные хуки (/src/hooks/)
```
hooks/
├── useActiveSessions.ts         # Управление активными сессиями интервью
├── useAudioRecording.ts         # Функционал записи аудио
├── useAuth.ts                   # Базовая аутентификация (deprecated)
├── useAuthSync.ts               # Синхронизация состояния авторизации
├── useCandidateAudioWebSocket.ts # Стриминг аудио кандидата в реальном времени
├── useCandidateTranscriptionWebSocket.ts # WebSocket транскрипция речи кандидата
├── useCombinedSessions.ts       # Объединение активных и завершенных сессий
├── useFloatingCoach.ts          # Плавающий AI-помощник
├── useInterview.ts              # Управление сессией собеседования
├── useInterviewSession.ts       # Обработка состояния собеседования
├── useMicRecording.ts           # Доступ к микрофону
├── useMinutesTimer.ts           # Таймер оставшихся минут
├── useNewAuth.ts                # Новая система аутентификации
├── useScreenshot.ts             # Захват экрана
├── useSessionHistoryCache.ts    # Кэширование истории сессий
├── useSessionRestore.ts         # Восстановление сессий после перезагрузки
├── useToken.ts                  # Управление токенами аутентификации
├── useTranscriptionCoach.ts     # AI-коуч на основе транскрипции
├── useTranscriptions.ts         # Управление транскрипциями
├── useTranscriptionWebSocket.ts # WebSocket транскрипция
└── useWebSocketChat.ts          # Чат в реальном времени через WebSocket
```

---

## 7. Безопасность и валидация

### A. Middleware (`src/middleware.js`)
**CSRF защита через Origin/Referrer валидацию:**
- Проверка допустимых доменов (interview-copilot.example.com, localhost в dev)
- Блокировка запросов с недопустимым Origin/Referrer
- Исключения для публичных API и аутентификации
- Логирование подозрительных запросов

**Управление маршрутами:**
- Защищенные маршруты (требуют JWT токен)
- Публичные API маршруты (обрабатывают auth самостоятельно)
- Редиректы для неавторизованных пользователей
- Debug заголовки для отладки

### B. Zod валидация (`src/lib/validations/auth.ts`)
**Комплексная защита от атак:**
- XSS: фильтрация `<script>`, `javascript:`, HTML тегов
- SQL Injection: блокировка UNION, SELECT, специальных символов
- NoSQL Injection: защита от MongoDB операторов ($where, $ne)
- Command Injection: фильтрация shell метасимволов (`;`, `&`, `|`)
- LDAP Injection: блокировка метасимволов (`*`, `(`, `)`)
- XML/XXE: защита от DOCTYPE, ENTITY definitions
- Path Traversal: блокировка `../` последовательностей

**Использование:**
```typescript
import { createSecureTextSchema } from '@/lib/validations/auth'
const schema = z.object({
  field: createSecureTextSchema(1, 100) // min, max length
})
```

### C. ApiInterceptor (`src/lib/apiInterceptor.ts` + `ApiInterceptorProvider`)
**Глобальная обработка HTTP ошибок:**
- Автоматический перехват всех fetch запросов
- Обработка 401 ошибок с автоматическим logout
- Безопасная очистка через `secureLogout` (fallback: чистка `localStorage` при сбое)
- Умное перенаправление (не циклится на auth страницах)
- Интеграция с wsRegistry для закрытия WebSocket соединений

**Использование:**
```tsx
// В root layout
<ApiInterceptorProvider>
  <App />
</ApiInterceptorProvider>
```

### D. Принципы безопасности
- Все формы используют Zod схемы с защитой от инъекций
- JWT токены только в HttpOnly cookies на клиенте
- Middleware блокирует подозрительные запросы на уровне Edge
- Двойная валидация: клиент (UX) + сервер (безопасность)
- Санитизация в компонентах FormFieldError для дополнительной защиты

---

## 8. API endpoints (FastAPI + Next.js proxy)

### Когда нужен новый endpoint
- Пользователь просит подключить новый API, например: "используй GET /api/backend/projects/"
- Нужен новый ресурс/метод для UI или тестов
- **ВАЖНО:** Сначала убедиться, что endpoint реально отсутствует

### Правила
- Источник истины и бизнес-логика — FastAPI
- В production `/api/backend/*` идёт напрямую в FastAPI через nginx
- В dev/preview поддерживается proxy в `src/app/api/backend/*` (без бизнес-логики)
- `src/app/api/auth/*` — кастомные auth endpoints (не NextAuth)
- Клиентский код делает fetch только на `/api/backend/*` (nginx → FastAPI)

### Последовательность
1. Реализовать endpoint в FastAPI (или подтвердить существующий)
2. Добавить/обновить proxy route в `src/app/api/backend/...` при необходимости
3. Подключить клиент и тесты (UX)

---

## 9. Протокол редизайна сайта

### Общие требования
**Дизайн-система**: Brand colors (#0E0E11 bg, #18181B card, #141416 input, #FA3600 primary), Inter font  
**Документация**: `docs/redesign-state.md` — отслеживание прогресса

### ⚠️ КРИТИЧЕСКИЕ ОГРАНИЧЕНИЯ

**ЗАПРЕЩЕНО ИЗМЕНЯТЬ**:
- ❌ Бизнес-логику компонентов и хуков
- ❌ API endpoints и их вызовы
- ❌ Amplitude аналитику (события, параметры, tracking)
- ❌ Схемы валидации (Zod schemas)
- ❌ Логику авторизации и токенов
- ❌ WebSocket подключения и обработчики
- ❌ Функциональность форм (только визуал)
- ❌ State management логику

**РАЗРЕШЕНО ИЗМЕНЯТЬ**:
- ✅ Визуальное представление (MUI sx prop, стили)
- ✅ Структуру JSX (при сохранении логики)
- ✅ Расположение элементов на странице
- ✅ Анимации и transitions
- ✅ Адаптивность (MUI responsive breakpoints)
- ✅ Иконки и изображения

### Компонентный подход

1. **ПРИОРИТЕТ ПЕРЕИСПОЛЬЗОВАНИЯ**:
   - Перед созданием нового компонента проверь `src/components/`
   - Ищи похожие паттерны в уже готовых страницах (главная)
   - Модернизируй существующие компоненты вместо создания новых

2. **ОБРАТНАЯ СОВМЕСТИМОСТЬ**:
   - При модернизации компонента сохраняй его API (пропсы)
   - Если старые страницы используют компонент — не ломай их
   - Добавляй новые пропсы с дефолтными значениями

3. **BARREL EXPORTS**:
   - Все компоненты экспортируются через `index.ts`
   - Пример: `export { Header } from './Header'`

### Технологический стек

**UI Framework**: Material-UI v7 (MUI7) — основной и единственный фреймворк  
**Стилизация**: MUI `sx` prop / `styled()` API + Tailwind CSS v4 `@theme` (токены в `src/app/globals.css`)  
**Layout**: MUI компоненты (Box, Stack, Container) + CSS Grid (предпочтительно вместо MUI Grid)

**Цвета**:
```css
@theme {
  --color-brand-bg: #0E0E11;
  --color-brand-card: #18181B;
  --color-brand-input: #141416;
  --color-brand-primary: #FA3600;
  --color-brand-secondary: #E8E8EA;
  --color-text-muted: #94A3B8;
  --color-text-subtle: #64748B;
  --color-signal-warning: #FB923C;
  --color-signal-success: #4ADE80;
  --color-signal-error: #F87171;
  --color-border-muted: rgba(255, 255, 255, 0.08);
  --color-surface-glass: rgba(30, 30, 35, 0.5);
  --color-overlay-strong: rgba(14, 14, 17, 0.8);
  --color-primary-90: rgba(250, 54, 0, 0.9);
}
```

**КРИТИЧНО: Все цвета через CSS variables**:
- ❗ **ЗАПРЕЩЕНО** хардкодить цвета в MUI sx/inline styles (`#141416`, `rgb()`, и т.д.)
- ❗ **ТОЛЬКО** через CSS variables: `backgroundColor: 'var(--color-brand-input)'`
- ❗ Новые цвета добавлять в `@theme` раздел `src/app/globals.css`
- ❗ Для прозрачности использовать существующие токены (`--color-*-rgb`, `--color-primary-*`, `--color-surface-*`, `--color-border-*`)
- ❗ Цель: Централизованное управление стилями

Использование в MUI sx: `sx={{ backgroundColor: 'var(--color-brand-bg)', color: 'var(--color-brand-primary)' }}`

**Шрифты**:
- Primary: Inter (с поддержкой кириллицы для всего сайта)
- Space Grotesk НЕ используется (не поддерживает кириллицу)
- Объявление в `layout.tsx` через `next/font/google`

**Иконки**:
- SVG из `/public/images/`
- `@mui/icons-material` для UI иконок
- Сохранять существующие иконки при редизайне

### Процесс работы (5 этапов)

#### Этап 0: Проверка переиспользуемых компонентов
**ОБЯЗАТЕЛЬНЫЙ ШАГ ПЕРЕД ЛЮБОЙ ВЁРСТКОЙ**

1. **Открыть `docs/components.md`**:
   - Проверить реестр существующих UI компонентов
   - Найти подходящие кнопки/поля/контейнеры/типографику
   - Оценить можно ли использовать существующие через props/variants

2. **Составить план компонентов**:
   ```markdown
   **Из существующих** (`docs/components.md`):
   - PrimaryButton → для CTA "Отправить"
   - BrandTextField → для поля email
   - GlassCard → для контейнера формы
   
   **Новые** (нужно создать):
   - PasswordStrengthIndicator → индикатор сложности пароля
   - SocialLoginButton → кнопки соц. сетей
   ```

3. **Если нужны новые компоненты**:
   - Создать в `src/components/ui/[category]/`
   - Добавить JSDoc с примером использования
   - Экспортировать через `src/components/ui/index.ts`
   - **ОБЯЗАТЕЛЬНО** добавить в `docs/components.md` с описанием

4. **Если компонент модернизирован/изменён**:
   - Обновить запись в `docs/components.md` (props, пример, статус)

#### Этап 1: Анализ и планирование
1. **Изучить текущую страницу**:
   - Прочитать код страницы целиком
   - Определить все используемые хуки
   - Найти все API вызовы
   - Выписать все Amplitude события
   
2. **Инвентаризация компонентов**:
   - Проверить `src/components/home/` (главная страница — reference)
   - Проверить `src/components/shared/` и `src/components/ui/`
   - Проверить `src/components/auth/` (если страница auth)
   - Составить список компонентов для переиспользования

3. **План компонентов**:
   ```markdown
   **Переиспользуемые**:
   - Header (из home) — навигация
   - Footer (из home) — подвал
   
   **Модернизируемые**:
   - PasswordInput — добавить dark mode (обратная совместимость)
   
   **Новые**:
   - LoginForm — специфичная логика входа
   ```

4. **Пошаговый план**:
   - Шаг 1: Модернизировать PasswordInput
   - Шаг 2: Создать LoginForm
   - Шаг 3: Интегрировать Header/Footer
   - Шаг 4: Обновить страницу `/login/page.tsx`

#### Этап 2: Создание/модернизация компонентов
**КРИТИЧНО: Сначала создать ВСЕ компоненты, потом интегрировать**

**ЗАПРЕЩЕНО дублировать стили**: Если видишь повторяющиеся MUI `sx` стили (одинаковые кнопки, поля, контейнеры) → создай переиспользуемый компонент в `src/components/ui/`

1. **Модернизация существующих**:
   ```typescript
   // Добавляем новые пропсы с дефолтами
   interface PasswordInputProps {
     // ...существующие пропсы
     variant?: 'light' | 'dark'; // новый проп
   }
   
   export function PasswordInput({ variant = 'light', ...props }: PasswordInputProps) {
     // Сохраняем старое поведение по умолчанию
   }
   ```

2. **Создание новых UI компонентов** (в `src/components/ui/`):
   - Соблюдать структуру: один компонент = один файл
   - JSDoc комментарий с описанием и примером
   - Типизация всех пропсов с дефолтными значениями
   - Использовать MUI7 компоненты (Button, TextField, Select, Box, Stack)
   - Стилизовать через MUI `sx` prop с CSS variables
   - Spread `{...props}` для передачи дополнительных MUI пропсов
   - Экспорт через barrel `src/components/ui/index.ts`
   - **ОБЯЗАТЕЛЬНО** добавить в `docs/components.md`

3. **Структура UI компонента**:
   ```typescript
   /**
    * Краткое описание компонента
    * 
    * @example
    * <PrimaryButton onClick={handleClick}>Нажми меня</PrimaryButton>
    */
   
   import { Button, ButtonProps } from '@mui/material'
   
   interface PrimaryButtonProps extends ButtonProps {
     // дополнительные пропсы если нужны
   }
   
   export function PrimaryButton({ children, ...props }: PrimaryButtonProps) {
     return (
       <Button
         sx={{
           backgroundColor: 'var(--color-brand-primary)',
           color: 'white',
           // ...остальные стили
         }}
         {...props}
       >
         {children}
       </Button>
     )
   }
   ```

4. **Требования к компонентам**:
   - Mobile-first адаптивность через MUI breakpoints
   - Dark mode по умолчанию
   - Семантический HTML
   - aria-labels для accessibility
   - Все цвета через CSS variables `var(--color-brand-*)`
   - Не хардкодить значения - использовать props для кастомизации

#### Этап 3: Интеграция
**ТОЛЬКО после создания всех компонентов**

1. **Замена разметки**:
   - Сохранить все `useState`, `useEffect`, `useCallback`
   - Сохранить все обработчики событий (`onClick`, `onChange`)
   - Заменить старые компоненты на новые
   - Обновить импорты

2. **Проверка логики**:
   - Все API вызовы работают
   - Все формы отправляются
   - Валидация работает
   - Редиректы не сломаны

3. **Проверка аналитики**:
   ```typescript
   // Проверить что все trackEvent вызовы сохранены
   trackEvent('mrk_cta_clicked', {
     cta_id: '...',
     cta_label: '...',
     // ...остальные параметры не трогать
   })
   ```

4. **Очистка**:
   - Проверить где используются старые компоненты (`grep_search`)
   - Если старые компоненты больше нигде не используются — удалить файлы
   - Обновить barrel exports (`index.ts`)

#### Этап 4: Финализация
1. **Тестирование**:
   - Desktop (1920px)
   - Tablet (768px)
   - Mobile (375px)
   - Проверить все состояния (loading, error, success)
   - Прогнать E2E тесты (UX) и разобрать ошибки

2. **Accessibility**:
   - Проверить навигацию с клавиатуры
   - Проверить screen reader (базово)
   - Валидные aria-labels

3. **Документация**:
   - Обновить `docs/redesign-state.md`:
   ```markdown
   ### [Название страницы]
   **Статус**: ✅ Завершено
   **Дата**: ДД.ММ.ГГГГ
   
   **Переиспользованные**: Header, Footer
   **Новые**: LoginForm
   **Модернизированные**: PasswordInput (+dark variant)
   **Удалённые**: OldComponent (не использовался)
   ```

4. **Git commit**:
   ```bash
   git add . && git commit -m "feat(auth): redesign login page - add dark theme, modernize PasswordInput, integrate brand colors, preserve all business logic and analytics" && git push
   ```

### Чек-лист перед коммитом

- [ ] Бизнес-логика не изменена
- [ ] API вызовы работают
- [ ] Amplitude события сохранены
- [ ] Валидация форм работает
- [ ] Адаптивность проверена (3 breakpoints)
- [ ] Accessibility базово проверена
- [ ] E2E тесты (UX) обновлены и прогнаны
- [ ] Скриншоты/ошибки из `test-results` / `playwright-report` просмотрены
- [ ] Тесты проверяют реальный функционал (без «подгонки» под успех)
- [ ] `docs/redesign-state.md` обновлен
- [ ] `docs/components.md` обновлен при изменении компонентов
- [ ] Компоненты экспортированы через barrel

### Референс: Компоненты главной страницы

Используй как образец для других страниц:
- `src/components/home/HeaderMUI.tsx` — навигация с мобильным drawer
- `src/components/home/HeroNewMUI.tsx` — hero с формой и демо
- `src/components/home/FooterMUI.tsx` — подвал с ссылками
- `src/components/home/*MUI.tsx` — остальные секции

Все используют:
- `@theme` цвета из `globals.css`
- Inter font
- Mobile-first подход
- Amplitude tracking
- Семантический HTML
