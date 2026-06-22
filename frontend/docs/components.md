# Реестр переиспользуемых UI компонентов

## Принципы работы с компонентами

1. **Перед созданием нового компонента** - проверить этот документ на наличие подходящего
2. **При создании нового компонента** - добавить описание в этот документ
3. **При изменении компонента** - обновить описание здесь

---

## 📊 Анализ главной страницы (Header + Hero)

### Выявленные паттерны повторяющихся стилей:

#### 1. Кнопки
- **Навигационные кнопки** (4 раза в Header): white текст, hover primary, transparent bg
- **Primary кнопка** (3 раза): primary bg, white текст, rounded corners
- **Secondary кнопка** (1 раз): transparent bg, border, white текст
- **Text кнопка** (2 раза): белый текст, без фона, только hover

#### 2. Текстовые поля
- **Brand TextField** (1 раз, но нужно будет везде): темный фон, white текст, primary focus

#### 3. Контейнеры
- **Card контейнер** (2 раза): полупрозрачный фон, backdrop blur, border
- **Alert контейнер** (2 раза): цветной фон с прозрачностью, border

#### 4. Типографика
- **Заголовок H1** (1 раз): крупный, bold, white, tracking
- **Body текст** (множество): slate-400 цвет, стандартный размер

---

## 🎨 Компоненты для создания

### 1. Кнопки (`src/components/ui/buttons/`)

#### `NavButton.tsx` ✅ (создан)
**Назначение**: Кнопки навигации в Header  
**Использование**: Header (навигационное меню)  
**Стили**: 
- Белый текст по умолчанию
- Hover → primary цвет
- Прозрачный фон
- Padding: 8px 12px
- Font size: 16px, weight: 400

#### `PrimaryButton.tsx` ✅ (создан)
**Назначение**: Основные CTA кнопки  
**Использование**: Header ("Начать"), Hero ("Получить ответ", "Создать аккаунт")  
**Стили**:
- Background: var(--color-brand-primary)
- Color: white
- Border radius: 12px
- Padding: 10px 24px
- Font weight: 600
- Hover: opacity 0.9 + translateY(-2px)

#### `SecondaryButton.tsx` ✅ (создан)
**Назначение**: Вторичные действия  
**Использование**: Hero ("Задать ещё вопрос")  
**Стили**:
- Background: rgba(255, 255, 255, 0.05)
- Border: 1px solid rgba(255, 255, 255, 0.08)
- Color: white
- Border radius: 12px
- Hover: rgba(255, 255, 255, 0.1)

#### `TextButton.tsx` ✅ (создан)
**Назначение**: Кнопки без фона (копировать, войти)  
**Использование**: Header ("Войти"), Hero (кнопка копирования)  
**Стили**:
- Color: white / slate-400
- Transparent background
- Hover: primary цвет
- Minimal padding

---

### 2. Поля ввода (`src/components/ui/inputs/`)

#### `BrandTextField.tsx` ✅ (создан)
**Назначение**: Стандартное текстовое поле с brand стилями  
**Использование**: Hero (поле вопроса), формы по всему сайту  
**Стили**:
- Background: var(--color-brand-input)
- Color: white
- Border radius: 8px
- Focus: 2px solid primary
- Placeholder: rgb(100, 116, 139)

---

### 3. Контейнеры (`src/components/ui/containers/`)

#### `GlassCard.tsx` ✅ (создан)
**Назначение**: Карточка с эффектом матового стекла  
**Использование**: Hero (форма вопроса), модальные окна  
**Стили**:
- Background: rgba(30, 30, 35, 0.5)
- Backdrop filter: blur(12px)
- Border: 1px solid rgba(255, 255, 255, 0.15)
- Border radius: 12px

#### `BrandCard.tsx` ✅ (создан)
**Назначение**: Стандартная карточка с brand фоном  
**Использование**: Hero (карточка с ответом)  
**Стили**:
- Background: var(--color-brand-card)
- Border: 1px solid rgba(255, 255, 255, 0.08)
- Border radius: 16px

#### `InfoAlert.tsx` ✅ (создан)
**Назначение**: Информационное уведомление с цветным акцентом  
**Использование**: Hero (лимит исчерпан), уведомления  
**Варианты**: success (green), info (blue), warning (orange), error (red)  
**Стили**:
- Background: rgba(color, 0.1)
- Border: 1px solid rgba(color, 0.3)
- Border radius: 12px

---

### 4. Типографика (`src/components/ui/typography/`)

#### `PageTitle.tsx` ✅ (создан)
**Назначение**: Главный заголовок страницы (H1)  
**Использование**: Hero, другие landing секции  
**Стили**:
- Font size: { xs: '3rem', md: '4.5rem' }
- Font weight: 700
- Color: white
- Letter spacing: -0.04em

#### `SectionSubtitle.tsx` ✅ (создан)
**Назначение**: Подзаголовок секции  
**Использование**: Hero, другие секции  
**Стили**:
- Font size: { xs: '1.125rem', md: '1.25rem' }
- Color: rgb(148, 163, 184)

#### `BodyText.tsx` ✅ (создан)
**Назначение**: Основной текст  
**Использование**: Везде  
**Стили**:
- Color: rgb(148, 163, 184)
- Font size: 14px / 16px

---

### 5. Badges (`src/components/ui/badges/`)

#### `BadgeLabel.tsx` ✅ (создан)
**Назначение**: Цветные бейджи с иконками для категорий/статусов  
**Использование**: LiveAssistant (все бейджи секций)  
**Варианты**: cyan, blue, purple, green, yellow, orange, red  
**Стили**:
- Background: rgba(color, 0.1)
- Border: 1px solid rgba(color, 0.2)
- Color: rgb(color-lighter)
- Border radius: 8px
- Font size: 14px, weight: 500
- Опциональная иконка слева

**Пример**:
```tsx
<BadgeLabel color="cyan" icon={<MicIcon />}>
  Система слушает интервью
</BadgeLabel>
```

---

### 6. Feature Cards (`src/components/ui/cards/`)

#### `FeatureStepCard.tsx` ✅ (создан)
**Назначение**: Карточка шага процесса с бейджем и описанием  
**Использование**: LiveAssistant (4 шага процесса)  
**Стили**:
- Background: var(--color-brand-card)
- Border: 1px solid rgba(255, 255, 255, 0.08)
- Border radius: 16px
- Padding: 24px
- Hover: translateY(-4px)

**Пример**:
```tsx
<FeatureStepCard
  badge={<BadgeLabel color="cyan">Шаг 1</BadgeLabel>}
  description="Описание шага"
/>
```
#### `FeatureListCard.tsx` ✅ (создан)
**Назначение**: Карточка с заголовком и списком пунктов  
**Использование**: LiveAssistant (3 колонки преимуществ)  
**Стили**:
- Список с зелёными галочками (Check icon)
- Font size: 14px
- Color: rgb(148, 163, 184)

---

## 🧩 Компоненты дашборда

### `ResumeUpload.tsx`
**Назначение**: Загрузка и управление резюме в профиле  
**Использование**: Вкладка «Резюме и профиль»  
**Ключевые пропсы**:
- `resume`, `resumeFilename`, `resumeInfo` — данные о резюме
- `isCheckingResume` — показать скелет при проверке статуса резюме
- `onUpload`, `onReplace`, `onDownload`, `onRemove` — действия с файлом

**Поведение**:
- При первом клике на «Выберите файл» показывает напоминание об ответственности за загрузку файлов AI Interview Copilot
- Факт просмотра напоминания сохраняется в `localStorage` (ключ `ai-interview-copilot.resume-upload-consent.v1:*`)

**Пример**:
```tsx
<FeatureListCard
  badge={<BadgeLabel color="yellow">Скорость</BadgeLabel>}
  items={['Ответы 0.3–2 сек', 'Быстрый режим']}
/>
```

### `InterviewForm.tsx`
**Назначение**: Создание нового интервью  
**Использование**: Вкладка «Новое интервью»  
**Ключевые особенности**:
- Перед стартом интервью показывает напоминание об ответственности за уведомление участника и обработку данных
- Факт просмотра напоминания сохраняется в `localStorage` (ключ `ai-interview-copilot.interview-consent.v1:*`)

#### `StatCard.tsx` ✅ (создан)
**Назначение**: Карточка статистики с большой цифрой и подписью  
**Использование**: Analysis (общий балл, тех навыки, soft skills)  
**Стили**:
- Background: var(--color-brand-card)
- Крупная цифра (2.5rem) с цветом (purple, blue, green, orange, red)
- Подпись 14px, slate-400
- Text align: center

**Пример**:
```tsx
<StatCard label="Общий балл" value="87%" color="purple" />
```

#### `InsightCard.tsx` ✅ (создан)
**Назначение**: Карточка инсайтов с иконкой, заголовком и списком  
**Использование**: Analysis (что исправить, рекомендации)  
**Варианты**: warning (yellow), success (green), info (blue)  
**Стили**:
- Цветной фон и border в зависимости от типа
- Иконка в круглом контейнере
- Список с цветными буллетами

**Пример**:
```tsx
<InsightCard
  type="warning"
  icon={<WarningIcon />}
  title="Что исправить"
  items={['Нет метрик', 'Не применён STAR']}
/>
```

---

### 7. Progress (`src/components/ui/progress/`)

#### `ProgressBar.tsx` ✅ (создан)
**Назначение**: Горизонтальный прогресс-бар с градиентом  
**Использование**: Analysis (конкретность, полнота, релевантность)  
**Стили**:
- Height: 8px
- Background: linear-gradient от primary к purple
- Smooth transition
- Label + процент

**Пример**:
```tsx
<ProgressBar label="Конкретность" value={85} />
```

---

### 8. Media (`src/components/ui/media/`)

#### `MediaPlaceholder.tsx` ✅ (создан)
**Назначение**: Заглушка под видео/картинку для лендинга до загрузки реальных ассетов  
**Использование**: Главная страница (Hero / Preparation / LiveAssistant)  
**Пропсы**:
- `variant`: `"video" | "image"` — тип превью
- `title`: string — заголовок превью
- `hint?`: string — подпись/подсказка (необязательно)
- `aspectRatio?`: number — соотношение сторон (по умолчанию 16/9)
- `icon?`: ReactNode — кастомная иконка (необязательно)

**Стили**:
- Border: `var(--color-border-muted)`
- Background: `var(--color-surface-glass)` / `var(--color-surface-ghost)`
- Иконка + подписи по центру

**Пример**:
```tsx
<MediaPlaceholder
  variant="video"
  title="Демо интерфейса"
  hint="Заменим на реальное видео"
/>
```

---

### 9. Иконки и SVG (`src/components/ui/icons/`)

#### `BurgerMenuIcon.tsx` ✅ (создан)
**Назначение**: Иконка бургер-меню с анимацией  
**Использование**: Header (мобильное меню)  
**Стили**: SVG с transition между состояниями (открыто/закрыто)

#### `SpinnerIcon.tsx` ✅ (создан)
**Назначение**: Анимированный спиннер загрузки  
**Использование**: Hero (генерация ответа), формы  
**Стили**: Круговая анимация, настраиваемый размер

---

## 📝 Статус реализации

### ✅ Созданные компоненты (17):

**Кнопки:**
- [x] NavButton - навигационные кнопки
- [x] PrimaryButton - основные CTA
- [x] SecondaryButton - вторичные действия
- [x] TextButton - текстовые кнопки

**Поля ввода:**
- [x] BrandTextField - текстовые поля

**Контейнеры:**
- [x] GlassCard - матовое стекло
- [x] BrandCard - стандартная карточка
- [x] InfoAlert - уведомления

**Типографика:**
- [x] PageTitle - заголовки H1
- [x] SectionSubtitle - подзаголовки
- [x] BodyText - основной текст

**Иконки:**
- [x] BurgerMenuIcon - бургер-меню
- [x] SpinnerIcon - спиннер загрузки

**Badges (бейджи):**
- [x] BadgeLabel - цветные бейджи с иконками (7 цветов)

**Feature Cards:**
- [x] FeatureStepCard - карточка шага процесса
- [x] FeatureListCard - карточка с заголовком и списком
- [x] StatCard - карточка статистики с цифрой
- [x] InsightCard - карточка инсайтов с иконкой

**Progress:**
- [x] ProgressBar - горизонтальный прогресс бар

**Media:**
- [x] MediaPlaceholder - заглушка под видео/картинку

**Экспорты:**
- [x] src/components/ui/index.ts - barrel export

**Рефакторинг:**
- [x] HeaderMUI - использует новые компоненты
- [x] HeroNewMUI - использует новые компоненты
- [x] LiveAssistantMUI - использует новые компоненты
- [x] AnalysisMUI - использует новые компоненты
- [x] FooterMUI - чистый MUI без новых компонентов

---

## 🔧 Использование

### Импорт:
```typescript
// Импортируем все UI компоненты через barrel
import { 
  PrimaryButton, 
  SecondaryButton, 
  NavButton,
  BrandTextField,
  GlassCard,
  PageTitle 
} from '@/components/ui'
```

### Пример использования:
```typescript
<GlassCard>
  <PageTitle>Заголовок</PageTitle>
  <BrandTextField placeholder="Введите текст..." />
  <PrimaryButton>Отправить</PrimaryButton>
</GlassCard>
```

---

## 📐 Правила разработки компонентов

### 1. Структура файла компонента:
```typescript
/**
 * Краткое описание компонента
 * x] `BadgeLabel` - цветные бейджи с иконками ✅ (создан для LiveAssistant)
- [x] `FeatureStepCard` - карточка шага процесса ✅ (создан для LiveAssistant)
- [x] `FeatureListCard` - карточка с списком пунктов ✅ (создан для LiveAssistant)
- [ ] `StatCard` - карточка статистики (для Analysis)
- [ ] `ProgressBar` - прогресс бар (для Analysis
 */

import { ComponentProps } from './types' // если есть сложные типы

export function ComponentName({ children, variant = 'default', ...props }: ComponentProps) {
  return (
    <Box sx={{ /* стили */ }} {...props}>
      {children}
    </Box>
  )
}
```

### 2. Требования к компоненту:
- JSDoc комментарий с описанием и примером
- TypeScript типы для всех пропсов
- Дефолтные значения для опциональных пропсов
- Spread `{...props}` для передачи дополнительных MUI sx
- Использование CSS variables для цветов
- Responsive стили через MUI breakpoints

### 3. Обязательные шаги при работе с вёрсткой:

#### Шаг 1: Планирование
Перед созданием/изменением экрана составь план:
- Какие секции будут на экране
- Из каких компонентов состоит каждая секция
- Какие взаимодействия и состояния нужны

#### Шаг 2: Поиск переиспользуемых компонентов
Проверь `docs/components.md`:
- Есть ли подходящие кнопки/поля/контейнеры
- Можно ли расширить существующий компонент через props
- Нужны ли варианты (variants) существующего компонента

#### Шаг 3: Создание недостающих компонентов
Если нужных компонентов нет:
- Создай новый компонент в `src/components/ui/`
- Добавь типы и JSDoc
- Экспортируй через `src/components/ui/index.ts`
- **ОБЯЗАТЕЛЬНО** добавь описание в `docs/components.md`

#### Шаг 4: Реализация
- Используй созданные компоненты
- Не дублируй стили - выноси в компоненты
- Сохраняй бизнес-логику в page/feature компонентах

#### Шаг 5: Документирование
Обнови `docs/components.md`:
- Отметь статус созданных компонентов ✅
- Добавь примеры использования
- Укажи где используется компонент

---

## 🎯 Следующие компоненты для создания

### Приоритет 1 (для остальных страниц главной):
- [ ] `FeatureCard` - карточка с фичей (LiveAssistant, Preparation, Analysis)
- [ ] `SectionContainer` - контейнер секции с padding и max-width
- [ ] `AnimatedGradient` - радиальный градиент фон (Hero, другие секции)

### Приоритет 2 (для форм):
- [ ] `FormField` - обертка поля формы с label и error
- [ ] `FileUpload` - компонент загрузки файла
- [ ] `CheckboxField` - кастомный чекбокс
- [ ] `SelectField` - кастомный select

### Приоритет 3 (для интерактива):
- [ ] `Modal` - модальное окно
- [ ] `Drawer` - боковая панель (уже используется в Header, выделить)
- [ ] `Tooltip` - всплывающая подсказка
- [ ] `Tabs` - табы переключения

---

## 💰 Pricing компоненты (MUI7)

### `PlanTypeSwitchMUI.tsx` ✅ (создан 2 января 2026)
**Назначение**: Переключатель типа тарифов (месячные/сессионные)  
**Местоположение**: `src/components/pricing/PlanTypeSwitchMUI.tsx`  
**Использование**: Страница тарифов `/upgrade`  
**Стили**:
- MUI ToggleButtonGroup (exclusive selection)
- CalendarMonth/Bolt иконки
- Градиент для выбранного состояния: `linear-gradient(90deg, var(--color-brand-primary), rgb(14, 165, 233))`
- Caption текст под каждой опцией
- Responsive (stack на mobile)

**Пример**:
```tsx
<PlanTypeSwitchMUI
  selectedType="monthly"
  onTypeChange={(type) => setSelectedType(type)}
/>
```

### `PricingHeroMUI.tsx` ✅ (создан 2 января 2026)
**Назначение**: Hero секция для страницы тарифов  
**Местоположение**: `src/components/pricing/PricingHeroMUI.tsx`  
**Использование**: Страница тарифов `/upgrade`  
**Стили**:
- Container maxWidth="lg"
- Typography variant="h1" с responsive fontSize: `{ xs: '2.5rem', md: '4rem' }`
- Centered text layout
- Поддержка JSX в title (градиентные spans)

**Пример**:
```tsx
<PricingHeroMUI
  title={
    <>
      Выберите <span className="gradient">тарифный план</span>
    </>
  }
  description="Незаметно получайте подсказки от ИИ"
/>
```

### `TariffCardMUI.tsx` ✅ (создан 2 января 2026)
**Назначение**: Карточка отдельного тарифа  
**Местоположение**: `src/components/pricing/TariffCardMUI.tsx`  
**Использование**: Страница тарифов `/upgrade`  
**Стили**:
- MUI Card с conditional border/shadow для популярных планов
- Absolute positioned Chips для бейджей "Популярный"/"Активен"
- Pricing display с conditional логикой (бесплатно/платно)
- Info box с целевой аудиторией (`backgroundColor: 'rgba(100, 116, 139, 0.2)'`)
- Features list с Check icons
- Hover эффект: `transform: 'translateY(-8px)'`
- Gradient button для CTA

**Функционал**:
- Includes `convertAPITariffToPricingPlan` helper для преобразования API данных
- Interface `PricingPlan` (11 полей): id, name, display_name, subtitle, targetAudience, minutes, price, price_display, period, popular, buttonText, planType, features

**Пример**:
```tsx
<TariffCardMUI
  plan={planData}
  isCurrentPlan={currentPlan === planData.id}
  onUpgrade={(planId) => handleUpgrade(planId)}
/>
```

### `PricingGridMUI.tsx` ✅ (создан 2 января 2026)
**Назначение**: Responsive grid layout для тарифных карточек  
**Местоположение**: `src/components/pricing/PricingGridMUI.tsx`  
**Использование**: Страница тарифов `/upgrade`  
**Стили**:
- CSS Grid с dynamic column calculation (`getGridColumns()`)
- Breakpoints для 2/3/4/5 планов
- maxWidth constraints по количеству планов:
  - 2 плана → 900px
  - 3 плана → 1200px
  - 4+ планов → xl
- Container maxWidth="xl"
- Maps over plans array, рендерит TariffCardMUI

**Пример**:
```tsx
<PricingGridMUI
  plans={[plan1, plan2, plan3]}
  currentPlan="basic"
  onUpgrade={(planId) => console.log(planId)}
/>
```

### `PaymentMethodsMUI.tsx` ✅ (создан 2 января 2026)
**Назначение**: Секция способов оплаты  
**Местоположение**: `src/components/pricing/PaymentMethodsMUI.tsx`  
**Использование**: Страница тарифов `/upgrade`  
**Стили**:
- Container maxWidth="md"
- Gradient card background
- Stack с payment method badges (МИР, СБП, MC, Visa)
- Каждый метод с gradient: МИР (green→blue), СБП (purple→pink), MC (red→orange), Visa (blue→blue)
- SSL security message с Security иконкой

**Пример**:
```tsx
<PaymentMethodsMUI />
```

---

## 📝 Компоненты интервью

### `NotesPopover.tsx` ✅ (обновлён 8 января 2026)
**Назначение**: Панель заметок для активной сессии интервью  
**Местоположение**: `src/components/interview/NotesPopover.tsx`  
**Использование**: `InterviewHeaderMUI.tsx` (иконка заметок)  
**Пропсы**:
- `sessionId: string` - ID активной сессии
- `isOpen: boolean` - открытие/закрытие панели
- `onClose: () => void` - закрытие панели
- `buttonRef: React.RefObject<HTMLButtonElement | null>` - якорь для позиционирования

**Стили**:
- MUI7 Box/Stack/Typography/IconButton
- Glass-подложка с градиентом и blur
- Таб-лист заметок с горизонтальным скроллом
- Контент заметки с вертикальным скроллом и адаптивной типографикой
- Цвета через CSS variables (`var(--color-brand-*)`)

**Пример**:
```tsx
<NotesPopover
  sessionId={String(sessionId)}
  isOpen={isNotesOpen}
  onClose={() => setIsNotesOpen(false)}
  buttonRef={notesButtonRef}
/>
```

---

**Дата создания**: 29 декабря 2025  
**Последнее обновление**: 8 января 2026  
