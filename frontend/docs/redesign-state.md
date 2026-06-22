# Состояние редизайна проекта Web Interview

## Общая информация
**Дата начала редизайна**: 25 декабря 2025 г.  
**Обновлено**: 8 января 2026 г.  
**Дизайн-система**: Brand colors (#0E0E11 bg, #18181B card, #141416 input, #FA3600 primary), Inter font  
**Технологический стек**: Next.js 14+, React, Material-UI v7 (MUI7), TypeScript

---

## ✅ Завершённые страницы

### 1. Главная страница (/)
**Статус**: ✅ Завершено - все секции мигрированы на MUI7  
**Дата завершения**: 2 января 2026  

**Секции на MUI7** (продакшн-готовы):
- ✅ `src/components/home/HeaderMUI.tsx` - Фиксированная шапка с навигацией и мобильным drawer
- ✅ `src/components/home/HeroNewMUI.tsx` - Hero секция с формой вопросов (убран лимит бесплатных вопросов)
- ✅ `src/components/home/LiveAssistantMUI.tsx` - Описание live-помощника (4 шага + 3 колонки фич)
- ✅ `src/components/home/PreparationMUI.tsx` - Секция подготовки с формой JD
- ✅ `src/components/home/AnalysisMUI.tsx` - Секция аналитики с метриками и инсайтами
- ✅ `src/components/home/FinalCTAMUI.tsx` - Финальный призыв к действию
- ✅ `src/components/home/FooterMUI.tsx` - Подвал сайта

**Созданные переиспользуемые UI компоненты** (`src/components/ui/`):
- ✅ `BadgeLabel` - Цветные бейджи с иконками (7 цветов)
- ✅ `FeatureStepCard` - Карточка шага процесса с hover эффектом
- ✅ `FeatureListCard` - Карточка со списком пунктов и галочками
- ✅ `StatCard` - Карточка статистики с большой цифрой (5 цветов)
- ✅ `ProgressBar` - Горизонтальный прогресс-бар с градиентом
- ✅ `InsightCard` - Карточка инсайтов с иконкой (3 типа: warning, success, info)

**Технические детали**:
- ✅ Все компоненты используют MUI7 (Box, Typography, Button, Stack)
- ✅ CSS Grid вместо MUI Grid (проще и стабильнее в v7)
- ✅ Цвета через CSS variables: `var(--color-brand-*)`
- ✅ Сохранена вся бизнес-логика и Amplitude аналитика
- ✅ Адаптивный дизайн через MUI breakpoints
- ✅ Dark theme по умолчанию
- ✅ Семантический HTML (accessibility)
- ✅ Barrel exports через `src/components/ui/index.ts`

---

### 2. Страница тарифов (/upgrade)
**Статус**: ✅ Завершено - полная миграция на MUI7  
**Дата завершения**: 2 января 2026  

**Новые MUI7 компоненты** (`src/components/pricing/`):
- ✅ `PlanTypeSwitchMUI.tsx` - ToggleButtonGroup для выбора типа тарифов (месячные/сессионные)
- ✅ `PricingHeroMUI.tsx` - Hero секция с заголовком и описанием
- ✅ `TariffCardMUI.tsx` - Карточка тарифа с ценой, фичами, CTA кнопкой, бейджами "Популярный"/"Активен"
- ✅ `PricingGridMUI.tsx` - Responsive grid для отображения тарифных карточек (CSS Grid)
- ✅ `PaymentMethodsMUI.tsx` - Секция способов оплаты (МИР, СБП, MC, Visa с градиентами)

**Интеграция**:
- ✅ Обновлен `/src/app/upgrade/page.tsx` - MUI компоненты с алиасами
- ✅ Состояния loading/error переведены на MUI (CircularProgress, Alert, Button)
- ✅ Сохранена бизнес-логика: получение тарифов из API, управление состоянием, handleUpgrade
- ✅ Интеграция с `convertAPITariffToPricingPlan` для преобразования данных API

**Barrel exports** (`src/components/pricing/index.ts`):
- ✅ Все MUI компоненты экспортируются
- ✅ Типы: PricingPlan, PlanType
- ✅ Утилита: convertAPITariffToPricingPlan

**Удалённые Tailwind компоненты**:
- ❌ `PricingCard.tsx`
- ❌ `PricingGrid.tsx`
- ❌ `PricingHero.tsx`
- ❌ `PaymentMethods.tsx`
- ❌ `PlanTypeSwitch.tsx`

**Технические детали**:
- ✅ MUI7: Box, Card, Typography, Button, ToggleButtonGroup, Chip, Stack, Alert, CircularProgress
- ✅ CSS Grid для адаптивной сетки тарифов (динамический расчёт колонок по количеству планов)
- ✅ Градиенты для популярных планов и способов оплаты
- ✅ Hover эффекты на карточках тарифов
- ✅ Цвета через CSS variables: `var(--color-brand-*)`
- ✅ Responsive дизайн: mobile-first breakpoints
- ✅ TypeScript strict mode, типизация всех props
- ✅ Сохранена API интеграция с `/api/backend/tariffs`

---

### 3. Юридические страницы (/terms, /consent)
**Статус**: ✅ Завершено - полная миграция на MUI7  
**Дата завершения**: 7 января 2026  

**Обновлённые страницы**:
- ✅ `/terms` - Пользовательское соглашение и политика конфиденциальности
- ✅ `/consent` - Согласие на запись экрана, аудио и обработку речи

**Переиспользованные**: HeaderMUI, FooterMUI  
**Новые**: —  
**Модернизированные**: —  
**Удалённые**: —  

**Технические детали**:
- ✅ MUI7: Container, Box, Stack, Typography, Divider, Link
- ✅ Контентные карточки с glass-эффектом и brand границами
- ✅ Семантические секции с `aria-labelledby`
- ✅ Цвета через CSS variables: `var(--color-brand-*)`

---

### 4. Страница интервью (/interview)
**Статус**: 🟡 В процессе - обновлена панель заметок  
**Дата обновления**: 8 января 2026  

**Обновления MUI7**:
- ✅ `src/components/interview/NotesPopover.tsx` - панель заметок переведена на MUI7, glass-стиль, новые состояния empty/error/loading, таб-лист и контент в брендовом оформлении
- ✅ Цвета через CSS variables (`var(--color-brand-*)`)
- ✅ Добавлена плавная анимация открытия панели

---

## 📋 Оставшиеся страницы для редизайна

### Аутентификация
- [ ] `/login` - Страница входа
- [ ] `/register` - Страница регистрации (многошаговая форма)
- [ ] `/forgot-password` - Восстановление пароля
- [ ] `/reset-password` - Сброс пароля
- [ ] `/recover-account` - Восстановление аккаунта
- [ ] `/auth/error` - Ошибки аутентификации

### Dashboard (личный кабинет)
**Статус**: ✅ Завершено - layout и все табы мигрированы на MUI7  
**Дата завершения**: 4 января 2026  
**Последнее обновление**: ProjectDetailView (деталка проекта) мигрирован на MUI7, модалки смены пароля/удаления аккаунта и меню профиля обновлены, унифицированы системные модалки (Alert/Confirm), страница 404 оформлена в стиле проекта (6 января 2026)

**Новые MUI7 компоненты Layout** (`src/components/dashboard/layout/`):
- ✅ `DashboardLayoutMUI.tsx` - Главный контейнер дашборда с MUI Box
- ✅ `TabContainerMUI.tsx` - Универсальный контейнер для контента табов

**Новые MUI7 компоненты Navigation** (`src/components/dashboard/navigation/`):
- ✅ `SidebarMUI.tsx` - Коллапсируемый sidebar (MUI Drawer, 320px ↔ 64px)
- ✅ `HeaderMUI.tsx` - Заголовок sidebar с логотипом/иконкой
- ✅ `ProfileSection.tsx` - Секция профиля в sidebar (MUI7: ListItem, ListItemButton, Lucide icons)
- ✅ `ToolsSection.tsx` - Секция инструментов в sidebar (MUI7: List, ListItemButton, Lucide icons)

**Новые MUI7 компоненты Content** (`src/components/dashboard/content/`):
- ✅ `ProfileContentMUI.tsx` - Контент таба "Резюме и профиль"
- ✅ `MyInterviewsContentMUI.tsx` - Контент таба "Мои собеседования"
- ✅ `PastInterviewsContentMUI.tsx` - Контент таба "Прошлые интервью" (полная миграция на MUI7)
- ✅ `PastInterviewsContent.tsx` - Обновлён: MUI7 компоненты, loading skeleton, brand colors
- ✅ `ProjectDetailView.tsx` - Главный компонент детальной страницы проекта (MUI7 Box/Stack)

**Новые MUI7 компоненты Project Detail Sections** (`src/components/dashboard/content/sections/`):
- ✅ `ProjectHeader.tsx` - Хедер с кнопками действий (ArrowBack, Edit, Delete, Link icons, Badge)
- ✅ `VacancyInfoSection.tsx` - Инфо о вакансии (Collapse animation, Work/Bolt icons, brand colors)
- ✅ `InterviewerQuestionsSection.tsx` - Список вопросов интервьюеру (HelpOutline, Collapse, ExpandMore)
- ✅ `CandidateAnswersSection.tsx` - Список ответов кандидата (Lightbulb, Collapse, brand primary)
- ✅ `ProjectStatusSection.tsx` - Статусы генерации (CircularProgress, ErrorOutline, Refresh)
- ✅ `ProjectDetailStates.tsx` - Loading/Error/NotFound states (Skeleton, Alert styles)

**Новые MUI7 компоненты Interview** (`src/components/dashboard/interview/`):
- ✅ `InterviewFormMUI.tsx` - Форма нового интервью (обёртка)
- ✅ `InterviewSessionCard.tsx` - Карточка сессии интервью (полная MUI7 миграция, lucide-react иконки)

**Обновлённые компоненты Profile** (`src/components/dashboard/profile/`):
- ✅ `UserProfileCard.tsx` - Мигрирован на MUI7 (аватар, бейджи, циркулярный прогресс)
- ✅ `UpgradeButton.tsx` - Мигрирован на MUI7 (оранжевый градиент)
- ✅ `ResumeUpload.tsx` - Мигрирован на MUI7 (drag & drop, action buttons, brand colors)

**Модалки и меню профиля** (`src/components/dashboard/modals/`, `src/components/dashboard/ui/`, `src/components/dashboard/tools/`):
- ✅ `ChangePasswordModal.tsx` - Модалка смены пароля переведена на MUI7, брендовые цвета и состояния успеха
- ✅ `DeleteAccountModal.tsx` - Модалка удаления аккаунта переведена на MUI7, предупреждения и подтверждение в brand стиле
- ✅ `ChangePasswordForm.tsx` - Форма смены пароля переведена на MUI7 поля и кнопки
- ✅ `KebabMenu.tsx` - Меню действий профиля (смена пароля/удаление) переведено на MUI7

**ProjectDetailView - детали миграции (6 января 2026)**:
- ✅ `ProjectDetailView.tsx`: Tailwind div → MUI Box (height: 100%, flex column)
  - Stack spacing={3} для секций вместо Tailwind space-y-6
  - Все импорты обновлены: Box, Stack из @mui/material
- ✅ `ProjectHeader.tsx`: MUI Stack layout, IconButton/Button actions, Badge для linked sessions
  - Иконки: ArrowBack, EditOutlined, DeleteOutline, Link (из @mui/icons-material)
  - Responsive Stack (column на xs, row на md+)
- ✅ `VacancyInfoSection.tsx`: MUI Collapse для expand/collapse
  - Work/Bolt иконки (зелёный цвет #22c55e)
  - Все события сохранены (dash_my_interview_vacancy_*)
- ✅ `InterviewerQuestionsSection.tsx`: Set<number> для expanded state
  - HelpOutline/ExpandMore иконки
  - Collapse для explanations с border-top separator
- ✅ `CandidateAnswersSection.tsx`: Аналогично questions, но Lightbulb icon (var(--color-brand-primary))
  - whiteSpace: 'pre-wrap' для текста ответов
- ✅ `ProjectStatusSection.tsx`: 3 состояния (pending/in_progress/failed)
  - CircularProgress с разными цветами по статусу
  - ErrorOutline для failed, Refresh button для retry
- ✅ `ProjectDetailStates.tsx`: Loading (Skeleton), Error (ErrorOutline), NotFound
  - ArrowBack кнопка для возврата к списку
  - Все 3 состояния в одном файле

**Прошлые интервью - детали миграции (6 января 2026)**:
- ✅ `InterviewSessionCard.tsx`: Tailwind → MUI7 (Box, Typography, Button, Stack)
  - Inline SVG → lucide-react (Clock, Calendar, Play, X, ChevronRight, ExternalLink, Link2)
  - Все цвета через CSS variables (var(--color-brand-card), var(--color-brand-primary))
  - Hover states с rgba цветами
  - Сохранены все обработчики и Amplitude события
- ✅ `PastInterviewsContent.tsx`: Tailwind → MUI7
  - Заголовок → MUI Typography
  - Error banner → MUI Alert (красная тема)
  - Empty state → lucide FileText icon в круглом фоне
  - Link/Unlink кнопка → MUI Box с lucide иконками (X, Link2)
  - Loading skeleton: 3 карточки с brand цветами (rgba(71, 85, 105, 0.5))
- ✅ Интеграция с ConfirmModal и LinkProjectModal сохранена
- ✅ Бизнес-логика: выбор сессий, привязка/отвязка проектов - не изменена

**Интеграция**:
- ✅ Обновлен `/src/app/dashboard/page.tsx` - использует DashboardLayoutMUI и все MUI контент компоненты
- ✅ Сохранена вся state-based маршрутизация между табами
- ✅ Сохранён localStorage sync для sidebar collapsed state
- ✅ Сохранены все Amplitude trackEvent вызовы
- ✅ Сохранены модальные окна (ChangePassword, DeleteAccount, Logout)

**Технические детали**:
- ✅ MUI7: Drawer, Box, Card, Avatar, List, ListItem, ListItemButton, ListItemIcon, ListItemText, IconButton, Tooltip, Skeleton, Stack
- ✅ Lucide-react иконки: User, MessageSquare, Briefcase, Clock, LogOut, ChevronLeft, ChevronRight
- ✅ Sidebar transitions: 0.3s ease-in-out
- ✅ Collapsed mode: только иконки с tooltips + пульсирующий индикатор активного интервью
- ✅ Expanded mode: UserProfileCard, UpgradeButton, ProfileSection (MUI7), ToolsSection (MUI7)
- ✅ ProfileSection: скелетная загрузка через MUI Skeleton, активное состояние с brand primary цветом
- ✅ ToolsSection: группировка меню на tools items и settings items, кастомный стиль для logout кнопки (красный), пульсирующий индикатор активного интервью
- ✅ Z-index сайдбара приведён к уровню Drawer, чтобы модалки отображались поверх
- ✅ Цвета через CSS variables: `var(--color-brand-*)` (primary, input, card)
- ✅ Barrel exports в `layout/index.ts` и `navigation/index.ts`
- ✅ Унифицированы системные модалки: общий слой `src/components/modals/` (AppDialog/AlertDialog/ConfirmDialog), legacy Success/Error/Info/Confirm/QueueLimit/AlreadyRegistered/LowMinutesWarning/LogoutConfirm удалены

**Оставшиеся страницы Dashboard**:
- [ ] `/dashboard/interview/[session_id]` - Просмотр конкретной сессии собеседования

### Функциональные страницы
- [x] `/interview` - Активная сессия собеседования ✅ **Завершено** (6 января 2026)
- [ ] `/upgrade` - Страница тарифов и подписки

### Статические страницы
- [x] `not-found` - Страница 404 (страница не найдена)
- [x] `/terms` - Условия использования ✅ **Завершено** (7 января 2026)
- [x] `/consent` - Согласие на обработку данных ✅ **Завершено** (7 января 2026)

### Блог
- [ ] `/blog` - Список статей блога
- [ ] `/blog/[slug]` - Отдельная статья

---

## 🎨 Требования к редизайну

### Компонентный подход
1. **СТРОГО**: Использовать Material-UI v7 (MUI7) для компонентов и кнопок
2. **ПРИОРИТЕТ**: Переиспользование существующих компонентов с модернизацией
3. **ОБРАТНАЯ СОВМЕСТИМОСТЬ**: При модернизации компонента сохранять API и пропсы для старых страниц
4. **BARREL EXPORTS**: Все компоненты экспортируются через `index.ts`

### Технологический стек
- **UI Components**: Material-UI v7 (MUI7) для кнопок, форм, модалок
- **Styling**: Tailwind CSS v4 с `@theme` директивой
- **Цвета**: ТОЛЬКО через `@theme` в `globals.css`
- **Шрифт**: Inter (с кириллицей для всего сайта)
  - Space Grotesk НЕ поддерживает кириллицу, используется только Inter
- **Иконки**: lucide-react или MUI icons

### Критические ограничения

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
- ✅ Визуальное представление (MUI компоненты, Tailwind классы)
- ✅ Структуру JSX (при сохранении логики)
- ✅ Расположение элементов на странице
- ✅ Анимации и transitions
- ✅ Адаптивность (responsive breakpoints)
- ✅ Иконки и изображения

**КРИТИЧНО: Работа с цветами**:
- ❗ **ВСЕ цвета ТОЛЬКО через `@theme` в `globals.css`**
- ❗ **ЗАПРЕЩЕНО** хардкодить цвета внутри компонентов (`#141416`, `rgb()`, и т.д.)
- ❗ **Все новые цвета** добавлять в `@theme` с префиксом `--color-brand-*`
- ❗ Использовать: `bg-brand-bg`, `bg-brand-card`, `bg-brand-input`, `bg-brand-primary`
- ❗ Цель: Весь стиль легко настраивается из одного места (`globals.css`)
- Amplitude аналитику (события, параметры)
- Схемы валидации (Zod)
- Логику авторизации и токенов
- WebSocket подключения
- Хуки и их внутреннюю логику

✅ **РАЗРЕШЕНО МЕНЯТЬ**:
- Визуальное представление (классы, стили)
- Структуру JSX (при сохранении логики)
- Расположение элементов
- Анимации и переходы
- Адаптивность (responsive breakpoints)

---

## 🔄 Процесс работы над страницей

### Этап 1: Анализ и планирование
1. Изучить текущую страницу (структура, логика, API)
2. Определить существующие компоненты для переиспользования
3. Составить список новых компонентов
4. Создать план пошаговой работы

### Этап 2: Компоненты
1. Проверить `src/components/` на наличие подходящих компонентов
2. Модернизировать существующие (с обратной совместимостью)
3. Создать новые компоненты только если нет альтернатив
4. Документировать пропсы в JSDoc комментариях

### Этап 3: Интеграция
1. Заменить старую разметку на новые компоненты
2. Сохранить все обработчики событий и хуки
3. Проверить аналитику (Amplitude события)
4. Тестировать функционал (не только визуал)

### Этап 4: Финализация
1. Проверка адаптивности (mobile, tablet, desktop)
2. Проверка accessibility (aria-labels, семантика)
3. Обновление `docs/redesign-state.md`
4. Git commit с описанием изменений

---

## 📝 Шаблон описания страницы

```markdown
### [Название страницы] ([путь])
**Статус**: 🔄 В работе / ✅ Завершено  
**Дата начала**: ДД.ММ.ГГГГ  
**Дата завершения**: ДД.ММ.ГГГГ  

**Переиспользованные компоненты**:
- `Component1` - описание использования
- `Component2` - описание использования

**Новые компоненты**:
- `Component3` - краткое описание
- `Component4` - краткое описание

**Модернизированные компоненты**:
- `Component5` - что изменено, обратная совместимость сохранена

**Технические детали**:
- Особенности реализации
- Проблемы и решения
- Аналитика сохранена: Да/Нет
```

---

## 🎯 Текущая задача

**Ожидание**: Пользователь называет следующую страницу для редизайна  
**Действие**: Построить детальный план → Реализовать → Обновить этот документ

---

## История изменений

### 25.12.2025
- ✅ Создан документ состояния редизайна
- ✅ Завершен редизайн главной страницы (/)
- ✅ Созданы 7 компонентов для главной
- ✅ Настроена система цветов через `@theme`

---

### 3. Страница интервью (/interview)
**Статус**: ✅ Завершено - полная миграция на MUI7  
**Дата завершения**: 6 января 2026  

**Новые MUI7 компоненты** (`src/components/dashboard/interview/mui/`):
- ✅ `InterviewHeaderMUI.tsx` - Полная шапка с кнопками записи, таймером, заметками, управлением сессией (482 строки)
- ✅ `ResizableLayoutMUI.tsx` - Адаптивный layout с вертикальными/горизонтальными ресайзерами, mobile responsive (~200 строк)
- ✅ `GPTResponsePanelMUI.tsx` - AI чат панель с табами (Latest/History), ReactMarkdown рендеринг, загрузка изображений, WebSocket states (800+ строк)
- ✅ `VideoPanelMUI.tsx` - Панель видео с отображением stream, скриншотами (full/area), VideoAreaSelector интеграция (~230 строк)
- ✅ `TranscriptionPanelMUI.tsx` - Панель транскрипций с выбором (множественным), отправкой в GPT, floating кнопками (~640 строк)

**Интеграция**:
- ✅ Обновлен `/src/app/interview/page.tsx` - все компоненты мигрированы на MUI7
- ✅ Barrel exports в `src/components/dashboard/interview/mui/index.ts`
- ✅ Оба layout режима (sidebar/split) работают с MUI компонентами

**Удалённые Tailwind компоненты**:
- ❌ `InterviewHeader.tsx` (заменён на InterviewHeaderMUI)
- ❌ `ResizableLayout.tsx` (заменён на ResizableLayoutMUI)
- ❌ `GPTResponsePanel.tsx` (заменён на GPTResponsePanelMUI)
- ❌ `VideoPanel.tsx` (заменён на VideoPanelMUI)
- ❌ `TranscriptionPanel.tsx` (заменён на TranscriptionPanelMUI)

**Сохранена вся функциональность** (100% business logic):
- ✅ 15 хуков (useTranscriptions, useWebSocketChat, useInterviewSession, useMicRecording, useScreenshot, и др.)
- ✅ Все API вызовы через secureFetch
- ✅ 10+ Amplitude событий (live_intrw_recording_*, live_intrw_ai_*, live_intrw_transcript_*, и др.)
- ✅ 3 WebSocket подключения (транскрипции, AI чат, candidate audio)
- ✅ Запись экрана с RecordRTC, запись микрофона
- ✅ Скриншоты с выбором области (VideoAreaSelector)
- ✅ Модальные окна (ActivityWarning, Confirm, Info)
- ✅ FloatingCoach для подсказок
- ✅ Таймер оставшихся минут
- ✅ NotesPopover интеграция
- ✅ Восстановление сессий (restoredTranscriptions, restoredChatMessages)

**Технические детали**:
- ✅ MUI7: Box, Tabs, Tab, TextField, Button, IconButton, Typography, Stack, Chip, Tooltip
- ✅ MUI Icons (outlined): FiberManualRecordOutlined, StopOutlined, SendOutlined, AttachFileOutlined, CameraAltOutlined, CropOutlined, MicOutlined, CheckCircleOutline
- ✅ ReactMarkdown с remarkGfm для рендеринга AI ответов
- ✅ Обработка изображений: processImageFile, getImageFromClipboard
- ✅ Валидация через createOptionalSecureTextSchema
- ✅ WebSocket состояния: connected/connecting/disconnected с разными UI
- ✅ Responsive layout с useMediaQuery breakpoints
- ✅ Выбор транскрипций с порядковыми номерами и плавающими кнопками
- ✅ История AI ответов с горизонтальным скроллом
- ✅ Screenshot preview с возможностью очистки
- ✅ Цвета через CSS variables: `var(--color-brand-*)`

---

## 📋 Оставшиеся страницы для редизайна
