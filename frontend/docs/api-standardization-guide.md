# 🏗️ Руководство по стандартизации авторизационной части API Endpoints

## 📋 Обзор

**API Projects** определён как эталон авторизационной архитектуры. Этот документ описывает только авторизационную часть endpoints.

⚠️ **ВАЖНО**: При стандартизации мы работаем **ТОЛЬКО с логикой авторизации**. Весь дополнительный функционал (валидация, бизнес-логика, форматирование данных) должен остаться неизменным!

## 🎯 Минимальный авторизационный паттерн

```typescript
import { NextRequest } from 'next/server'
import { proxyRequestWithAuth } from '@/lib/tokenHelper'
import { withCsrfProtection } from '@/lib/server/withCsrfProtection'

const BACKEND_PATH = 'backend/your-endpoint'

export const GET = withCsrfProtection(async (request: NextRequest) => {
  const res = await proxyRequestWithAuth(request, BACKEND_PATH, 'GET')
  return res
}, { scope: 'your-scope' })

export const POST = withCsrfProtection(async (request: NextRequest) => {
  // ✅ СОХРАНЯЕМ любую бизнес-логику (валидация, форматирование, etc.)
  const body = await request.json()
  const validatedData = someValidationFunction(body) // Пример сохранения функционала
  
  const res = await proxyRequestWithAuth(request, BACKEND_PATH, 'POST', validatedData)
  return res
}, { scope: 'your-scope' })
```

## 🔧 Компоненты авторизации

### 1. **`proxyRequestWithAuth` helper**
- ✅ Автоматическое извлечение токенов из cookies (`access_token`, `refresh_token`)
- ✅ Автоматический refresh токена при 401 ошибке
- ✅ Проксирование к FastAPI backend
- ✅ Правильная обработка ошибок и headers

### 2. **`withCsrfProtection` wrapper**
- ✅ CSRF токен валидация
- ✅ Origin/Referrer проверка
- ✅ Rate limiting protection
- ✅ Structured error responses

### 3. **`secureFetch` на клиенте**
- ✅ Автоматическая обработка CSRF токенов
- ✅ Интеграция с `csrfScope` параметром
- ✅ Автоматический logout при 401 ошибках
- ✅ Проверка клиентских хуков на использование `secureFetch`

## Обновление CSRF конфигурации

В `src/lib/server/withCsrfProtection.ts` добавить новые scopes для нового подключаемого эндпоинта:

```typescript
const validScopes = [
  'projects',    // ✅ Уже есть
  'profile',     // ✅ Уже есть  
  'files',       // 🆕 Добавить для файлов
  'sessions',    // 🆕 Добавить для session management
  'interview',   // 🆕 Добавить для interview endpoints
  'tariffs'      // 🆕 Добавить для тарифные планы
]
```

## ✅ Чек-лист авторизации для endpoint

### Серверные компоненты (API Routes):
- [ ] `import { proxyRequestWithAuth } from '@/lib/tokenHelper'`
- [ ] `import { withCsrfProtection } from '@/lib/server/withCsrfProtection'`
- [ ] `const BACKEND_PATH` для backend routing
- [ ] CSRF scope в `withCsrfProtection(handler, { scope: 'название' })`
- [ ] **СОХРАНЕНА вся бизнес-логика** (валидация, форматирование, обработка ошибок)

### Клиентские компоненты (Hooks):
- [ ] Все API вызовы используют `secureFetch` вместо обычного `fetch`
- [ ] Указан правильный `csrfScope` параметр в `secureFetch`
- [ ] Проверены все хуки типа `useProjects`, `useProfile`, etc.

### После рефакторинга:
- [ ] Добавить scope в CSRF конфигурацию (`src/lib/csrfConfig.ts`)
- [ ] Протестировать авторизацию и CSRF защиту
- [ ] Убедиться что весь функционал сохранен и работает

## 🚨 Принципы стандартизации

### ✅ ЧТО УБИРАЕМ:
- Ручную обработку токенов авторизации
- Ручную обработку 401 ошибок и refresh токенов
- Избыточное логирование (rid, timing, console.log повсюду)
- Дублированный код try/catch и error handling

### ❌ ЧТО НЕ ТРОГАЕМ:
- **Валидацию данных** (Zod схемы, проверки полей)
- **Бизнес-логику** (форматирование данных, особые проверки)
- **Специфичную обработку ошибок** бизнес-логики
- **Кастомные заголовки** и параметры запросов
- **Трансформации данных** для бэкенда

### 🔍 КОГДА СПРАШИВАТЬ:
Если в endpoint есть сложная логика, которую непонятно оставлять или убирать - **обязательно спросить** перед изменением!

## 📱 Стандартизация клиентских хуков

### Обязательная проверка secureFetch

При стандартизации API endpoints необходимо проверить все связанные клиентские хуки:

```typescript
// ❌ НЕПРАВИЛЬНО - обычный fetch без CSRF защиты
const response = await fetch('/api/projects', { method: 'GET' })

// ✅ ПРАВИЛЬНО - secureFetch с указанием CSRF scope
const response = await secureFetch('/api/projects', { 
  method: 'GET',
  csrfScope: 'projects' 
})
```

### Поиск хуков для обновления:

1. **Найти все хуки:** `grep -r "useProjects\|useProfile\|useFiles" src/hooks/`
2. **Проверить fetch вызовы:** `grep -r "fetch('/api/" src/hooks/`
3. **Обновить на secureFetch:** Добавить правильный `csrfScope`

### Пример исправления:

```typescript
// Было
const res = await fetch('/api/projects', { method: 'GET' })

// Стало  
const res = await secureFetch('/api/projects', { 
  method: 'GET',
  csrfScope: 'projects'
})
```