# AI Interview Copilot - Interview Platform

Платформа для проведения онлайн собеседований с AI-поддержкой и функциями записи аудио, транскрипции речи в реальном времени и интеллектуальными подсказками.

## Оглавление

- [Технический стек](#технический-стек)
- [Техническая реализация записи медиа](#техническая-реализация-записи-медиа)
- [Архитектура проекта](#архитектура-проекта)
- [Система управления пользователями (Dashboard)](#система-управления-пользователями-dashboard)
- [Система проведения интервью (Interview Panel)](#система-проведения-интервью-interview-panel)
- [Система аутентификации](#система-аутентификации)
- [Deployment](#deployment)
- [Development](#development)

## Технический стек

### Основные технологии
- **Frontend Framework**: Next.js 15.3.3 с App Router
- **UI Framework**: React 19.0.0 
- **Язык разработки**: TypeScript 5 со строгой типизацией
- **Стилизация**: Tailwind CSS 4 с кастомными CSS переменными
- **Шрифты**: Geist Sans и Geist Mono (оптимизированы через next/font)

### Аутентификация и безопасность
- **NextAuth**: Используется только credentials (email/пароль) поток, OAuth отключён
- **Двойная система авторизации**: NextAuth сессии + localStorage токены
- **Компоненты**: `AuthProvider`, `TokenValidator`, `AuthStateHandler`
- **Синхронизация**: Кастомный хук `useAuthSync` для синхронизации токенов

### Аудио и медиа обработка
- **Запись аудио**: RecordRTC 5.6.2 с поддержкой WebRTC
- **Медиа рекордер**: media-recorder-js 2.1.0
- **Аудио анализ**: Кастомные утилиты для анализа аудио уровней
- **Поддерживаемые форматы**: WAV (128kbps), PCM 16-bit для стриминга
- **Захват экрана**: getDisplayMedia API с аудио треками браузера
- **Обработка в реальном времени**: AudioContext с ScriptProcessor
- **Транскрипция**: Deepgram WebSocket API с моделью Nova-3

### WebSocket коммуникация
- **Чат в реальном времени**: `useWebSocketChat` хук
- **Транскрипция**: `useTranscriptionWebSocket` для стриминга
- **Кандидатский канал**: `useCandidateAudioWebSocket` для аудио данных

### API и бэкенд интеграция
- **Прокси API**: `/api/backend/*` для проксирования запросов к `interview-copilot.example.com`
- **Интервью API**: `/api/interview/sessions` для управления сессиями
- **Аутентификация API**: `/api/auth/*` для обработки авторизации

## Техническая реализация записи медиа

### Обзор системы записи

Платформа реализует комплексную систему записи и обработки аудио/видео в реальном времени:

1. **Захват экрана вкладки** через `getDisplayMedia` API
2. **Запись микрофона кандидата** через `getUserMedia` API  
3. **Обработка аудио в реальном времени** с помощью `AudioContext`
4. **Потоковая передача в Deepgram** для транскрипции
5. **Архивация записей** в WAV формате через RecordRTC

### Конфигурация аудио системы

#### Константы обработки аудио
```typescript
export const AUDIO_CONFIG: AudioConfig = {
  sampleRate: 16000,      // Частота дискретизации для Deepgram
  channels: 1,            // Моно канал для оптимизации
  bitsPerSample: 16,      // 16-битная глубина
  chunkSize: 1024,        // Размер чанка в байтах
  bufferSize: 1024        // Размер буфера ScriptProcessor
}
```

#### Параметры Deepgram транскрипции
```typescript
export const DEEPGRAM_CONFIG: DeepgramConfig = {
  model: 'nova-3',           // Продвинутая модель транскрипции
  language: 'multi',         // Мультиязычная поддержка
  smartFormat: true,         // Умное форматирование текста
  interimResults: true,      // Промежуточные результаты
  punctuate: true,          // Автоматическая пунктуация
  endpointing: '500',       // Детекция пауз 500мс
  utterance_end_ms: '1000', // Конец высказывания 1сек
  vad_events: true          // События детекции голоса
}
```

### Система захвата экрана

#### getDisplayMedia конфигурация
```typescript
// Запрос разрешения на захват экрана/вкладки
const stream = await navigator.mediaDevices.getDisplayMedia({
  video: true,    // Обязательно для получения аудио разрешения
  audio: {
    echoCancellation: false,   // Отключено для чистой записи
    noiseSuppression: false,   // Отключено для максимального качества
    sampleRate: 44100,         // Высокая частота дискретизации
  }
})
```

**Технические особенности:**
- **Браузерная поддержка**: Chrome 72+, Firefox 66+, Safari 13+
- **Аудио извлечение**: Только аудиотреки из MediaStream
- **Валидация**: Проверка наличия аудиотреков перед обработкой

### Обработка аудио в реальном времени

#### AudioContext для Deepgram
```typescript
// Создание контекста с оптимальной частотой
const audioContext = new AudioContext({ 
  sampleRate: 16000    // Оптимальная частота для speech-to-text
})

const source = audioContext.createMediaStreamSource(audioOnlyStream)
```

#### ScriptProcessor для чанкования
```typescript
// Процессор с буфером 4096 сэмплов для экрана
const processor = audioContext.createScriptProcessor(4096, 1, 1)

processor.onaudioprocess = (event) => {
  const inputData = event.inputBuffer.getChannelData(0)
  
  // Конвертация Float32Array в PCM 16-bit
  const pcmData = new Int16Array(inputData.length)
  for (let i = 0; i < inputData.length; i++) {
    const sample = Math.max(-1, Math.min(1, inputData[i]))
    pcmData[i] = sample < 0 ? sample * 0x8000 : sample * 0x7FFF
  }
  
  // Отправка в Deepgram WebSocket
  sendAudioData(new Uint8Array(pcmData.buffer))
}
```

### Запись микрофона кандидата

#### getUserMedia параметры
```typescript
const stream = await navigator.mediaDevices.getUserMedia({
  audio: {
    echoCancellation: true,    // Включено для микрофона
    noiseSuppression: true,    // Включено для чистоты речи
    sampleRate: 16000,         // Частота для Deepgram
    channelCount: 1,           // Моно канал
  }
})
```

**Отличия конфигурации:**

| Параметр | Экран | Микрофон |
|----------|-------|----------|
| echoCancellation | false | true |
| noiseSuppression | false | true |
| sampleRate | 44100 Hz | 16000 Hz |
| bufferSize | 4096 | 1024 |

### Архивация с RecordRTC

#### Конфигурация записи
```typescript
const recordRTC = new RecordRTC(audioOnlyStream, {
  type: 'audio',
  mimeType: 'audio/wav',                    // WAV формат для архива
  recorderType: RecordRTC.StereoAudioRecorder,
  numberOfAudioChannels: 2,                // Стерео для качества
  sampleRate: 44100,                       // Высокое качество
  desiredSampRate: 44100,                  // Без ресэмплинга  
  bitrate: 128000,                         // 128 kbps битрейт
  disableLogs: true
})
```

#### Чанкование по времени
```typescript
// Рекурсивная запись чанков по 500мс
const recordChunk = async () => {
  recordRTC.startRecording()
  
  setTimeout(() => {
    recordRTC.stopRecording(async () => {
      const blob = recordRTC.getBlob()
      
      // Валидация размера (пропуск пустых чанков)
      if (blob.size <= 50) {
        console.warn('Пустой чанк, пропускаем')
        return
      }
      
      // Продолжение записи если активна
      if (!stoppedRef.current) {
        await recordChunk()
      }
    })
  }, 500)  // Интервал 500мс
}
```

### WebSocket стриминг в Deepgram

#### Подключение к API
```typescript
const wsUrl = `wss://api.deepgram.com/v1/listen?${params}`
const websocket = new WebSocket(wsUrl, ['token', apiKey])

// Отправка PCM данных в бинарном формате
sendAudioData(audioChunk: Uint8Array) {
  if (websocket?.readyState === WebSocket.OPEN) {
    websocket.send(audioChunk.buffer)
  }
}
```

### PCM конвертация и форматы данных

#### Float32 в PCM 16-bit
```typescript
// Клампинг и масштабирование
const sample = Math.max(-1, Math.min(1, inputData[i]))
pcmData[i] = sample < 0 ? sample * 0x8000 : sample * 0x7FFF
```

#### Структура аудиочанка
```
Байт 0-1:   Сэмпл 1 (16-bit PCM Little Endian)
Байт 2-3:   Сэмпл 2 (16-bit PCM Little Endian)  
...         ...
Байт N-1,N: Сэмпл N/2 (16-bit PCM Little Endian)
```

**Расчет размеров:**
- Экранный буфер 4096: 8192 байт каждые ~256мс при 16kHz
- Микрофонный буфер 1024: 2048 байт каждые ~64мс при 16kHz
- RecordRTC чанки: 500мс архивных данных в WAV

### Управление ресурсами и очистка

#### Безопасная остановка
```typescript
const stopRecording = () => {
  stoppedRef.current = true
  
  // Уничтожение RecordRTC
  if (recorderRef.current?.destroy) {
    recorderRef.current.destroy()
  }
  
  // Закрытие AudioContext  
  if (audioContextRef.current?.state !== 'closed') {
    audioContextRef.current.close()
  }
  
  // Остановка MediaStream треков
  mediaStreamRef.current?.getTracks().forEach(track => track.stop())
}
```

### Производительность и браузерная поддержка

#### Потребление ресурсов

| Компонент | CPU | Память | Сеть |
|-----------|-----|--------|------|
| getDisplayMedia | 5-10% | 50MB | - |
| AudioContext | 2-5% | 10MB | - |
| WebSocket стриминг | 1-2% | 5MB | 32kbps |
| RecordRTC архив | 3-8% | 20MB | - |

#### Браузерная совместимость

| API | Chrome | Firefox | Safari | Edge |
|-----|--------|---------|---------|------|
| getDisplayMedia | 72+ | 66+ | 13+ | 79+ |
| AudioContext | 35+ | 25+ | 14.1+ | 79+ |
| ScriptProcessor | 35+ | 25+ | 14.1+ | 79+ |

### Безопасность и разрешения

**Требуемые разрешения:**
1. **Захват экрана** - явный запрос браузера у пользователя
2. **Микрофон** - требует HTTPS и пользовательского разрешения  
3. **Аудио обработка** - выполняется локально без дополнительных разрешений

**Защита данных:**
- Локальная обработка перед отправкой
- Зашифрованные WebSocket соединения (WSS)
- Автоматическая очистка буферов при остановке
- Отсутствие постоянного хранения аудио на клиенте

## Архитектура проекта

### Файловая структура

#### Корневая директория
```
/
├── ecosystem.config.js          # PM2 конфигурация для продакшена
├── deploy.sh                    # Скрипт автоматического деплоя
├── next.config.ts              # Конфигурация Next.js с headers
├── package.json                # Зависимости и npm скрипты
├── tsconfig.json              # TypeScript конфигурация
└── public/                    # Статические ресурсы и WASM файлы
```

#### Исходный код (`/src/`)

**Маршруты приложения (`/app/`)**
```
app/
├── layout.tsx                  # Root layout с AuthProvider
├── page.tsx                   # Главная страница
├── globals.css               # Tailwind CSS + кастомные стили  
├── api/                      # API Routes
│   ├── auth/                # NextAuth endpoints
│   ├── backend/            # Прокси к внешнему API
│   └── interview/          # Interview API endpoints
├── dashboard/              # Пользовательский дашборд
├── interview/              # Интерфейс проведения интервью
└── [auth pages]/           # login, register, forgot-password
```

**Компоненты (`/components/`)**
```
components/
├── AuthProvider.tsx           # Context для токенов + NextAuth
├── TokenValidator.tsx         # Валидация JWT токенов
├── AuthStateHandler.tsx       # Синхронизация состояния авторизации
├── *Modal.tsx                # Модальные окна (Success, Error, Info, etc.)
├── auth/                     # Компоненты авторизации
├── dashboard/               # Компоненты дашборда
│   ├── navigation/         # Sidebar и Header
│   ├── interview/          # Mock интервью компоненты
│   ├── profile/           # Управление профилем
│   └── tools/             # Инструменты дашборда
└── ui/                     # Переиспользуемые UI компоненты
```

**Кастомные хуки (`/hooks/`)**
```
hooks/
├── useAudioRecording.ts       # WebRTC запись с анализом уровня
├── useAuth.ts                # Основная логика авторизации  
├── useAuthSync.ts            # Синхронизация NextAuth + localStorage
├── useWebSocketChat.ts       # WebSocket чат с типизацией
├── useTranscriptionWebSocket.ts  # Стриминг транскрипции
├── useCandidateAudioWebSocket.ts # Аудио канал для кандидатов
├── useInterviewSession.ts    # Управление сессией интервью
├── useScreenshot.ts         # Захват экрана для анализа
└── useLogoutHotkeys.ts      # Горячие клавиши выхода
```

**Сервисы (`/services/`)**
```
services/
├── profileApi.ts            # API для работы с профилем
└── tariffsApi.ts           # API тарифных планов
```

**Утилиты (`/utils/`)**
```
utils/
├── audioUtils.ts            # Аудио анализ и оптимизация
├── constants.ts            # Конфигурационные константы
└── imageUtils.ts           # Обработка изображений
```

### Ключевые технические решения

**1. Двойная аутентификация**
```typescript
// Синхронизация NextAuth и localStorage токенов
const TokenProvider = ({ children }) => {
  const tokenData = useToken()
  useAuthSync() // Синхронизирует состояние между системами
  
  return (
    <TokenContext.Provider value={tokenData}>
      {children}
    </TokenContext.Provider>
  )
}
```

**2. WebRTC аудио запись**
```typescript
// Оптимальная конфигурация записи с анализом уровня
export function useAudioRecording({ onAudioData, onError }) {
  const [recordingState, setRecordingState] = useState<RecordingState>({
    isRecording: false,
    isLoading: false,
  })
  
  const startRecording = async () => {
    const mimeType = getOptimalMimeType()
    const audioContext = createOptimalAudioContext()
    // ... WebRTC MediaRecorder setup
  }
}
```

**3. WebSocket архитектура**
```typescript
// Типизированные WebSocket сообщения
interface WebSocketChatMessage {
  type: 'chat' | 'image' | 'response' | 'status'
  message: string
  timestamp?: string
}

// Реконнект логика с экспоненциальной задержкой
const reconnectWebSocket = useCallback(() => {
  const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000)
  setTimeout(() => connectWebSocket(), delay)
}, [reconnectAttempts])
```

**4. Прокси API маршруты**
```typescript
// /api/backend/* - проксирование к interview-copilot.example.com
export async function POST(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  
  const response = await fetch('https://interview-copilot.example.com/api/backend/interview/sessions', {
    method: 'POST',
    headers: {
      'Authorization': authHeader || '',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body)
  })
  
  return NextResponse.json(await response.json())
}
```

**5. PM2 Production Setup**
```javascript
// ecosystem.config.js - Production configuration
module.exports = {
  apps: [{
    name: 'ai-interview-copilot-frontend',
    script: 'node_modules/.bin/next',
    args: 'start',
    cwd: '/root/ai-interview-copilot-frontend/ai-interview-copilot-frontend',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    }
  }]
}
```

## Deployment

This project is configured for automatic deployment using a custom bash script and PM2 process manager.

### Production Server Configuration

- **Server IP**: 203.0.113.11
- **Deployment Path**: `/root/ai-interview-copilot-frontend/ai-interview-copilot-frontend/`
- **Port**: 3000
- **Process Manager**: PM2
- **Memory Limit**: 1GB per instance

### Automatic Deployment Process

The `deploy.sh` script handles complete deployment automation:

1. **Pre-deployment checks**: Verifies sshpass installation and server connectivity
2. **Repository sync**: Pulls latest changes from GitLab repository
3. **Dependencies**: Runs `npm install` to update packages
4. **Build process**: Executes `npm run build` for production optimization
5. **Process management**: Stops existing PM2 process and starts new instance
6. **Health check**: Verifies application is running on port 3000

```bash
# Manual deployment
./deploy.sh

# The script automatically:
# - Connects via SSH with password authentication
# - Updates the codebase from git repository
# - Installs/updates npm dependencies  
# - Builds the Next.js application
# - Restarts PM2 process with zero downtime
```

### PM2 Process Management

Production environment uses PM2 for process management with the following features:

- **Auto-restart**: Automatic restart on crashes
- **Memory monitoring**: Restart if memory usage exceeds 1GB
- **Log management**: Separate files for output, errors, and combined logs
- **Single instance**: Configured for single-instance deployment
- **Environment**: NODE_ENV=production, PORT=3000

### Security Headers

Next.js configuration includes security headers:

```typescript
// next.config.ts - Security configuration
const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: '/(.*)',
      headers: [
        {
          key: 'Permissions-Policy',
          value: 'browsing-topics=()'
        }
      ]
    }]
  }
}
```

## Система управления пользователями (Dashboard)

Dashboard представляет собой многофункциональную панель управления с модульной архитектурой и адаптивным интерфейсом.

### Основная архитектура Dashboard

#### 1. Точка входа - `/src/app/dashboard/page.tsx`

**Система загрузки и аутентификации**:
```typescript
// Двойная проверка авторизации
const { data: session } = useSession()
const { token, user } = useToken()

// Проверка авторизации с редиректом
useEffect(() => {
  if (sessionStatus === 'loading' || !session) {
    router.push('/login')
    return
  }
}, [session, sessionStatus])

// Загрузка профиля пользователя
useEffect(() => {
  const loadProfile = async () => {
    try {
      const profile = await getUserProfile()
      setProfileData(profile.user_data)
    } catch (error) {
      console.error('Ошибка загрузки профиля:', error)
    }
  }
  loadProfile()
}, [])
```

**Управление активными сессиями**:
```typescript
// Загрузка активных сессий интервью
const loadActiveSessions = useCallback(async () => {
  try {
    const sessions = await getActiveSessions()
    setProfileData(prev => prev ? { ...prev, active_sessions: sessions } : null)
  } catch (error) {
    console.error('Ошибка загрузки сессий:', error)
  }
}, [])
```

#### 2. Layout система - `DashboardLayout`

**Адаптивная структура**:
```typescript
interface DashboardLayoutProps {
  activeTab: string
  onTabChange: (tab: string) => void
  menuItems: MenuItem[]
  profileData?: { name: string; email: string } | null
  planData?: { planName: string; remainingMinutes: number } | null
  sidebarCollapsed?: boolean  // Внешнее управление состоянием
  hideDescription?: boolean   // Скрытие описания для детального просмотра
}
```

**Управление сайдбаром**:
- Сохранение состояния в `localStorage`
- Поддержка внешнего управления через props
- Автоматическое восстановление состояния при перезагрузке

#### 3. Навигационная система - `DashboardSidebar`

**Структура меню**:
```typescript
const menuItems: MenuItem[] = [
  { id: 'interview', label: 'Интервью', icon: '🎯' },
  { id: 'past-interviews', label: 'Прошлые интервью', icon: '📋' },
  { id: 'profile', label: 'Профиль', icon: '👤' },
  { id: 'resume', label: 'Резюме', icon: '📄' },
  { id: 'tools', label: 'Инструменты', icon: '🔧' }
]
```

**Профильная секция**:
- Отображение данных пользователя с loading состояниями
- Информация о тарифном плане
- Кнопка выхода из системы

### Контентная архитектура - Content Components

#### 1. InterviewContent - Управление интервью

**Активные сессии**:
```typescript
// Фильтрация только активных сессий
const activeSessions = sessions.filter(session => session.status === 'active')

// Управление состоянием загрузки для каждой сессии
const [loadingSessions, setLoadingSessions] = useState<Set<string>>(new Set())

// Операции с сессиями
const handleCompleteSession = async (sessionId: string) => {
  setLoadingSessions(prev => new Set([...prev, sessionId]))
  try {
    await closeInterviewSession(sessionId)
    onSessionUpdate?.()
    setSuccessModal({ isOpen: true, message: 'Сессия успешно закрыта!' })
  } catch (error) {
    setErrorModal({ isOpen: true, message: `Ошибка: ${error.message}` })
  }
}
```

#### 2. InterviewForm - Создание новых интервью

**Валидация и создание сессии**:
```typescript
const createInterviewSession = async () => {
  // Валидация полей
  if (!formData.position) {
    setInfoModal({ message: 'Заполните позицию', type: 'warning' })
    return
  }
  
  // Отправка запроса
  const sessionData = {
    user_id: parseInt(user.id),
    vacancy: formData.jobUrl || '',
    position: formData.position,
    goal: formData.goal || ''
  }
  
  const response = await fetch('/api/backend/session/init', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}` },
    body: JSON.stringify(sessionData)
  })
}
```

#### 3. ProfileContent, ResumeContent, ToolsContent

Каждый контентный компонент инкапсулирует:
- Собственную логику состояния
- API взаимодействия
- Error handling
- Loading состояния
- Модальные окна для уведомлений

### API интеграция - ProfileAPI

#### Основные функции:

**Получение профиля пользователя**:
```typescript
export const getUserProfile = async (): Promise<UserProfileResponse> => {
  const token = getToken()
  if (!token) throw new Error('No access token found')
  
  const response = await fetch('/api/backend/profile', {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  
  if (!response.ok) {
    if (response.status === 401) handleTokenExpiry()
    throw new Error(`HTTP ${response.status}`)
  }
  
  return response.json()
}
```

**Управление сессиями**:
```typescript
// Получение активных сессий
export const getActiveSessions = async (): Promise<InterviewSession[]>

// Закрытие сессии досрочно  
export const closeInterviewSession = async (sessionId: string): Promise<void>

// Создание новой сессии (через InterviewForm)
```

## Система проведения интервью (Interview Panel)

Интерфейс интервью представляет собой комплексную систему с множественными WebSocket подключениями, записью медиа и AI-интеграцией.

### Архитектура Interview Panel

#### 1. Точка входа - `/src/app/interview/page.tsx`

**Проверка валидности сессии**:
```typescript
const { session, isLoading: sessionLoading, isValidSession } = useInterviewSession()

// Автоматический редирект если сессия невалидна
useEffect(() => {
  if (!sessionLoading && !isValidSession) {
    router.push('/dashboard')
  }
}, [sessionLoading, isValidSession])
```

**Инициализация множественных WebSocket подключений**:
```typescript
// 1. WebSocket для аудио кандидата
const candidateWS = useCandidateTranscriptionWebSocket({
  onError: (error) => console.error('❌ Ошибка WebSocket кандидата:', error)
})

// 2. Транскрипция интервьюера
const { transcriptions, startTranscription, stopTranscription, sendAudioData } = useTranscriptions()

// 3. AI чат для получения подсказок
const { initializeWebSocket, sendMessage, sendImage } = useWebSocketChat({
  onResponse: (response) => updateGPTResponses(response),
  onImageResponse: (response) => handleImageResponse(response)
})
```

#### 2. Система записи медиа

**Двойная запись - экран + микрофон**:
```typescript
// Запись экрана интервью (основная запись)
const [isRecording, setIsRecording] = useState(false)
const recorderRef = useRef<any>(null) // RecordRTC для экрана

// Запись микрофона кандидата (отдельный поток)
const { isRecording: isMicRecording, startRecording: startMicRecording } = useMicRecording({
  onAudioData: (audioData) => candidateWS.sendAudioChunk(audioData)
})
```

**Интегрированный запуск записи**:
```typescript
const startRecording = async () => {
  try {
    // 1. Запуск основной записи экрана
    const mediaStream = await startScreenRecording()
    
    // 2. Автоматический запуск записи микрофона
    await handleStartMicRecordingAutomatic()
    
    // 3. Инициализация WebSocket подключений
    initializeWebSocket()
    startTranscription()
  } catch (error) {
    handleRecordingError(error)
  }
}

// Тихий запуск микрофона без пользовательского уведомления
const handleStartMicRecordingAutomatic = async () => {
  try {
    await startMicRecording()
  } catch (error) {
    console.warn('⚠️ Микрофон недоступен, продолжаем без записи речи кандидата')
  }
}
```

#### 3. Layout система - Resizable панели

**Основная структура интерфейса**:
```typescript
<ResizableLayout
  leftPanel={
    <VideoPanel mediaStream={mediaStreamRef.current} />
  }
  rightPanel={
    <SplitLayout
      topPanel={<GPTResponsePanel responses={gptResponses} />}
      bottomPanel={<TranscriptionPanel transcriptions={allTranscriptions} />}
      initialTopHeight={60}
      minTopHeight={40}
      maxTopHeight={80}
    />
  }
  initialLeftWidth={65}
  minLeftWidth={40}
  maxLeftWidth={80}
/>
```

**Сохранение состояния layout**:
- Автоматическое сохранение пропорций в `localStorage`  
- Восстановление при перезагрузке страницы
- Адаптивное изменение размеров

#### 4. Система скриншотов и AI интеграция

**Захват экрана**:
```typescript
const handleTakeScreenshot = async (area?: ScreenshotArea) => {
  if (!mediaStreamRef.current) return
  
  // Проверка на существующий скриншот
  if (pendingScreenshot) {
    showNotification('Можно отправить только один скриншот', 'warning')
  }
  
  // Захват области или всего экрана
  const base64Data = await takeScreenshotBase(mediaStreamRef.current, area)
  if (base64Data) {
    setPendingScreenshot(base64Data)
  }
}
```

**Отправка в AI чат**:
```typescript
const handleSendGPTMessage = async (message: string) => {
  setGptLoading(true)
  
  // Создание записи для UI
  const tempResponse = {
    id: Date.now().toString(),
    question: message,
    response: '', // Заполнится при получении ответа
    timestamp: new Date(),
    hasImage: !!pendingScreenshot
  }
  setGptResponses(prev => [...prev, tempResponse])
  
  // Отправка через WebSocket
  if (pendingScreenshot) {
    await sendWebSocketImage(message, pendingScreenshot)
    setPendingScreenshot(null)
  } else {
    await sendWebSocketMessage(message)
  }
}
```

#### 5. Завершение интервью

**Безопасное завершение всех процессов**:
```typescript
const handleEndSession = async () => {
  setEndingSession(true)
  try {
    // 1. Остановка всех записей
    if (isRecording) await stopRecording()
    if (isMicRecording) stopMicRecording()
    
    // 2. Закрытие WebSocket подключений
    disconnectWebSocket()
    stopTranscription()
    
    // 3. Закрытие сессии на сервере
    if (session?.id) {
      await closeInterviewSession(session.id.toString())
    }
    
    // 4. Редирект в dashboard
    router.push('/dashboard')
  } catch (error) {
    console.error('Ошибка завершения сессии:', error)
  }
}
```

### Компоненты Interview Panel

#### InterviewHeader
- Кнопки управления записью
- Информация о текущей сессии
- Кнопка завершения интервью

#### VideoPanel  
- Отображение записываемого контента
- Контролы скриншотов  
- Кнопки управления записью

#### TranscriptionPanel
- Отображение транскрипций в реальном времени
- Автоскролл к последним сообщениям

#### GPTResponsePanel
- История вопросов и ответов
- Поле ввода с поддержкой скриншотов
- Превью прикрепленных изображений

## Система аутентификации

### Архитектура аутентификации

Система использует единый поток аутентификации через email/пароль с хранением access token в localStorage.

#### Компоненты системы аутентификации

**AuthProvider** (`/src/components/AuthProvider.tsx`)
- Обертка приложения для SessionProvider
- Интеграция NextAuth с React контекстом
- Глобальное состояние аутентификации

**TokenValidator** (`/src/components/TokenValidator.tsx`)
- Валидация localStorage токенов
- Автоматическое обновление токенов
- Обработка истекших токенов

**AuthStateHandler** (`/src/components/AuthStateHandler.tsx`)
- Синхронизация NextAuth сессий и localStorage токенов
- Логика выхода из системы
- Обработка состояний загрузки

#### Хуки для аутентификации

**useToken** (`/src/hooks/useToken.ts`)
```typescript
export const useToken = () => {
  const [token, setToken] = useState<string | null>(null)
  const [user, setUser] = useState<User | null>(null)
  
  // Загрузка токена из localStorage
  useEffect(() => {
    const savedToken = getToken()
    const savedUser = getUser()
    
    if (savedToken && savedUser) {
      setToken(savedToken)
      setUser(savedUser)
    }
  }, [])
  
  return { token, user, setToken, setUser }
}
```

**useAuthSync** (`/src/hooks/useAuthSync.ts`)
```typescript
export const useAuthSync = () => {
  const { data: session } = useSession()
  const { token } = useToken()
  
  // Синхронизация состояний
  useEffect(() => {
    if (session && !token) {
      // Пользователь авторизован через NextAuth, но нет localStorage токена
      handleTokenSync(session)
    }
  }, [session, token])
}
```

### Потоки аутентификации

#### 1. Регистрация по email/паролю

```
1. Заполнение формы регистрации
2. POST /api/auth/register с данными
3. Создание учетной записи на backend
4. Автоматическая авторизация
5. Сохранение токена в localStorage
```

#### 2. Авторизация

```
1. Заполнение формы входа
2. POST /api/auth/signin с credentials
3. Валидация через NextAuth CredentialsProvider
4. Создание сессии при успешной валидации
5. Автоматическое получение и сохранение токенов
```

### API эндпоинты аутентификации

#### `/api/auth/signin` - Вход в систему
```typescript
// POST запрос
{
  email: string
  password: string
}

// Response при успехе
{
  user: { id: string, email: string, name: string }
  token: string
}
```

#### `/api/auth/register` - Регистрация
```typescript
// POST запрос  
{
  email: string
  password: string
  name: string
}

// Response при успехе
{
  user: { id: string, email: string, name: string }
  message: "Пользователь успешно зарегистрирован"
}
```

#### `/api/auth/[...nextauth]` - NextAuth endpoints (credentials only)
- `GET /api/auth/signin` - Страница входа
- `POST /api/auth/signin` - Обработка входа
- `GET /api/auth/signout` - Выход из системы
- `GET /api/auth/session` - Текущая сессия

### Защита маршрутов

#### Server-side защита (middleware)
```typescript
// middleware.ts
export function middleware(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')
  const pathname = request.nextUrl.pathname
  
  // Защищенные маршруты
  if (pathname.startsWith('/dashboard') || pathname.startsWith('/interview')) {
    if (!token) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
  }
}
```

#### Client-side защита (компоненты)
```typescript
// Проверка в компонентах
const ProtectedPage = () => {
  const { data: session, status } = useSession()
  
  if (status === 'loading') return <Loading />
  if (!session) {
    router.push('/login')
    return null
  }
  
  return <PageContent />
}
```

### Обработка ошибок аутентификации

#### Автоматическое обновление токенов
```typescript
// Перехват ошибок 401 в API вызовах
const handleTokenExpiry = () => {
  removeToken()
  removeUser()
  window.location.href = '/login?reason=token_expired'
}

// В API запросах
if (response.status === 401) {
  handleTokenExpiry()
  throw new Error('Token expired')
}
```

<!-- Раздел обработки ошибок OAuth удалён после удаления внешних провайдеров -->

## Деплой и продакшн

### PM2 экосистема

**ecosystem.config.js**:
```javascript
module.exports = {
  apps: [{
    name: 'ai-interview-copilot-frontend',
    script: 'npm',
    args: 'start',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    }
  }]
}
```

### Скрипт автоматического деплоя

**deploy.sh**:
```bash
#!/bin/bash
echo "🚀 Запуск автоматического деплоя..."

# Обновление кода
git pull origin main

# Установка зависимостей
npm install

# Сборка проекта
npm run build

# Перезапуск PM2
pm2 reload ecosystem.config.js
pm2 save

echo "✅ Деплой завершен успешно!"
```

### Команды управления

```bash
# Запуск в продакшене
npm run start

# Перезапуск через PM2
pm2 restart ai-interview-copilot-frontend

# Мониторинг
pm2 monit

# Логи
pm2 logs ai-interview-copilot-frontend
```

---

Создано с ❤️ для эффективных онлайн собеседований

## Development

### Getting Started

1. **Clone the repository**
   ```bash
   git clone https://gitlab.com/example-org/ai-interview-copilot.git
   cd ai-interview-copilot-frontend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Run development server**
   ```bash
   npm run dev
   ```

4. **Open application**
   Navigate to [http://localhost:3000](http://localhost:3000)

### Project Scripts

```json
{
  "scripts": {
    "dev": "next dev",           // Development server
    "build": "next build",       // Production build
    "start": "next start",       // Production server
    "lint": "next lint",         // ESLint checking
    "deploy": "./deploy.sh"      // Deploy to production
  }
}
```

### Key Features Implementation

**1. Audio Recording & Transcription**
- Real-time audio capture using MediaRecorder API
- WebRTC optimization for different browsers
- Audio level analysis and visual feedback

**2. Interview Session Management**
- Session creation and management through `/api/interview/sessions`
- Real-time WebSocket communication for chat and responses
- Screenshot capture for context analysis
- Background processing for AI suggestions

**3. Authentication Flow**
- Dual authentication system (NextAuth + localStorage tokens)
- Automatic token synchronization and validation
- Secure API proxying to backend services
- Session persistence across page refreshes

**4. Responsive UI Components**
- Tailwind CSS 4 with custom CSS variables
- Dark theme support with system preference detection
- Modal system for user notifications
- Mobile-first responsive design

### Environment Configuration

The application uses the following environment structure:

- **Development**: `npm run dev` (port 3000)
- **Production**: PM2 managed process (port 3000)
- **Build**: Next.js static optimization enabled
- **Fonts**: Geist Sans/Mono with automatic optimization