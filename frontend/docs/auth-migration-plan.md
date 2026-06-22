# План миграции страниц авторизации на MUI7

**Дата создания**: 2 января 2026  
**Статус**: 📋 План разработан  
**Технологический стек**: Next.js 14+, React, Material-UI v7, TypeScript  
**Дизайн-система**: Brand colors (#0E0E11 bg, #18181B card, #141416 input, #FA3600 primary), Inter font

---

## 📊 Обзор страниц авторизации

### Текущее состояние (Tailwind CSS)
Все страницы используют:
- **Стили**: Tailwind CSS с gradient backgrounds
- **Компоненты**: `<AuthLayout>`, `<DarkPasswordInput>`, `<FormFieldError>`
- **Валидация**: React Hook Form + Zod schemas
- **Аутентификация**: `useAnonAuth` hook с CSRF защитой
- **Аналитика**: Amplitude tracking для всех событий
- **Модальные окна**: ErrorModal, SuccessModal, QueueLimitModal, AlreadyRegisteredModal
- **Цвета**: cyan-blue gradient (нужно → orange)

### Страницы для миграции (5):
1. ✅ `/login` - Страница входа (простая, 1 форма)
2. ✅ `/register` - Страница регистрации (сложная, 3-шаговая форма с анимациями)
3. ✅ `/forgot-password` - Восстановление пароля (простая, 1 поле email)
4. ✅ `/reset-password` - Сброс пароля (средняя, 2 поля + токен валидация)
5. ✅ `/recover-account` - Восстановление аккаунта (средняя, email + password)

### Компоненты для миграции (6):
1. ✅ `AuthLayout.tsx` - Layout wrapper (используется всеми 5 страницами)
2. ✅ `DarkPasswordInput.tsx` - Password input с show/hide
3. ✅ `DarkPasswordInputField.tsx` - Password field для React Hook Form
4. ✅ `ProgressBar.tsx` - Индикатор шагов (только для register)
5. ✅ `RegisterStepTransition.tsx` - Анимация переходов (только для register)
6. ✅ `index.ts` - Barrel exports

---

## 🎯 Оценка сложности

| Страница | Сложность | Причина | Время |
|----------|-----------|---------|-------|
| `/forgot-password` | 🟢 Низкая | 1 форма, 1 поле, простая логика | 1-2 часа |
| `/recover-account` | 🟡 Средняя | 2 поля, URL params, state management | 2-3 часа |
| `/reset-password` | 🟡 Средняя | Token validation из URL, 2 поля password, async validation | 2-3 часа |
| `/login` | 🟡 Средняя | 2 поля, queue system, 2 модальных окна | 2-3 часа |
| `/register` | 🔴 Высокая | 3-шаговая форма, 4 модальных окна, animations, step-specific validation, state coordination | 4-6 часов |
| `AuthLayout` | 🟢 Низкая | Wrapper компонент, radial gradient background, back button | 1 час |
| `DarkPasswordInput` | 🟢 Низкая | Simple controlled component с toggle | 0.5 часа |
| `ProgressBar` | 🟢 Низкая | Progress indicator с шагами | 0.5 часа |
| `RegisterStepTransition` | 🟡 Средняя | CSS animations для slide transitions | 1 час |

**Итого**: ~15-20 часов

---

## 🚀 Миграционная стратегия

### Фазы миграции (7 этапов):

#### **Фаза 0: Анализ и подготовка** (30 минут)
- [x] Изучить все 5 страниц авторизации
- [x] Изучить 6 auth компонентов
- [x] Проверить docs/components.md на переиспользуемые компоненты
- [x] Составить план миграции
- [x] Определить порядок работы

#### **Фаза 1: Создание AuthLayoutMUI** (1 час)
**Приоритет**: 🔥 Критический (используется всеми 5 страницами)

**Что мигрировать**:
- `src/components/auth/AuthLayout.tsx` → `AuthLayoutMUI.tsx`

**Что создаётся**:
- Radial gradient background (orange + white) как на главной
- Back button to homepage
- Title с оранжевым градиентом (вместо cyan-blue)
- Subtitle support
- Glass card effect для контента

**MUI компоненты**:
- Box (контейнер с gradients)
- Container (центрирование)
- Typography (title, subtitle)
- Button/IconButton (back button)
- Paper/Card (glass card effect)

**Tailwind → MUI mapping**:
```typescript
// OLD (Tailwind)
bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900
bg-slate-800/80 backdrop-blur-sm
bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent

// NEW (MUI)
sx={{
  background: 'linear-gradient(135deg, #0E0E11 0%, #18181B 50%, #0E0E11 100%)',
  backgroundColor: 'rgba(24, 24, 27, 0.8)',
  backdropFilter: 'blur(12px)',
  backgroundImage: 'linear-gradient(90deg, var(--color-brand-primary), rgb(251, 146, 60))',
  backgroundClip: 'text',
  WebkitBackgroundClip: 'text',
  WebkitTextFillColor: 'transparent'
}}
```

**Что сохраняем**:
- Props interface (children, title, subtitle, showBackButton, onBackClick)
- Логику back button
- Структуру (background → card → content)
- Семантику HTML

**Что меняем**:
- Cyan-blue gradients → Orange gradients
- Tailwind classes → MUI sx prop
- Decorative circles → Radial gradients (как на главной)

#### **Фаза 2: Создание auth-specific MUI компонентов** (2 часа)

##### **2.1. PasswordFieldMUI** (30 минут)
**Что мигрировать**: `DarkPasswordInput.tsx` + `DarkPasswordInputField.tsx`

**Что создаётся**:
- Unified password field с show/hide toggle
- Support для React Hook Form (registerProps)
- Error state styling
- Disabled state

**MUI компоненты**:
- TextField (базовый input)
- InputAdornment (иконка toggle)
- IconButton (кнопка show/hide)

**Props**:
```typescript
interface PasswordFieldMUIProps {
  label?: string
  placeholder?: string
  registerProps?: UseFormRegisterReturn // для React Hook Form
  error?: boolean
  helperText?: string
  disabled?: boolean
  value?: string // для controlled mode
  onChange?: (value: string) => void // для controlled mode
}
```

**Tailwind → MUI mapping**:
```typescript
// OLD (Tailwind)
bg-slate-700/50 border border-slate-600
focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400

// NEW (MUI)
sx={{
  '& .MuiOutlinedInput-root': {
    backgroundColor: 'var(--color-brand-input)',
    '& fieldset': {
      borderColor: 'rgba(148, 163, 184, 0.3)',
    },
    '&:hover fieldset': {
      borderColor: 'rgba(251, 146, 60, 0.5)',
    },
    '&.Mui-focused fieldset': {
      borderColor: 'var(--color-brand-primary)',
    },
  },
}}
```

##### **2.2. ProgressBarMUI** (30 минут)
**Что мигрировать**: `ProgressBar.tsx`

**Что создаётся**:
- Step indicator для multi-step forms
- Current step highlighting (orange)
- Completed steps с checkmark
- Connecting lines между steps

**MUI компоненты**:
- Stepper (базовый)
- Step
- StepLabel
- StepConnector (кастомизированный)

**Props**:
```typescript
interface ProgressBarMUIProps {
  currentStep: number // 1-based
  totalSteps: number
  completedSteps?: number[] // опционально для кастомной логики
}
```

**Tailwind → MUI mapping**:
```typescript
// OLD (Tailwind)
bg-cyan-400 shadow-lg shadow-cyan-400/50 // current step
bg-cyan-600 // completed step
bg-slate-600 // uncompleted step

// NEW (MUI)
sx={{
  '& .MuiStepIcon-root.Mui-active': {
    color: 'var(--color-brand-primary)',
    boxShadow: '0 0 16px rgba(250, 54, 0, 0.5)',
  },
  '& .MuiStepIcon-root.Mui-completed': {
    color: 'rgb(251, 146, 60)',
  },
}}
```

##### **2.3. StepTransitionMUI** (1 час)
**Что мигрировать**: `RegisterStepTransition.tsx`

**Что создаётся**:
- Slide transitions между шагами
- Direction-aware animations (forward/backward)
- Smooth opacity transitions

**MUI компоненты**:
- Slide (MUI transition component)
- Fade (опционально для opacity)
- Box (wrapper)

**Props**:
```typescript
interface StepTransitionMUIProps {
  stepKey: string | number
  children: React.ReactNode
  direction: 'forward' | 'backward'
}
```

**CSS Animations → MUI Transitions**:
```typescript
// OLD (CSS animations)
@keyframes slideInRight {
  from { opacity: 0; transform: translateX(40px); }
  to { opacity: 1; transform: translateX(0); }
}

// NEW (MUI Slide)
<Slide
  direction={direction === 'forward' ? 'left' : 'right'}
  in={true}
  timeout={350}
  mountOnEnter
  unmountOnExit
>
  {children}
</Slide>
```

#### **Фаза 3: Миграция простых страниц** (3-4 часа)

##### **3.1. Forgot Password** (1-1.5 часа)
**Приоритет**: 🟢 Низкий  
**Порядок**: 1️⃣ (начинаем с самого простого)

**Структура страницы**:
```
<AuthLayoutMUI>
  <form>
    <EmailField />
    <SubmitButton />
  </form>
  <BackToLoginLink />
</AuthLayoutMUI>
<ErrorModal />
<SuccessModal />
```

**Что мигрировать**:
- AuthLayout → AuthLayoutMUI
- Tailwind form → MUI form components
- Gradient button → MUI Button с orange gradient
- Links → MUI Link/Button

**Что сохраняем** (НЕ ТРОГАТЬ):
- `useForm` с `forgotPasswordSchema`
- `useAnonAuth` хук и все его callbacks
- `trackEvent()` вызовы (все без изменений)
- Логику onSubmit
- ErrorModal, SuccessModal

**MUI компоненты**:
- TextField (email field)
- Button (submit, links)
- Typography (текст)
- Link (navigation)

**Amplitude события** (сохраняем):
- `auth_forgot_viewed`
- `auth_forgot_send_link_clicked`
- `auth_forgot_email_field_clicked`
- `auth_forgot_email_filled`
- `auth_forgot_back_clicked`
- `auth_forgot_return_to_login_clicked`

##### **3.2. Recover Account** (1.5-2 часа)
**Приоритет**: 🟡 Средний  
**Порядок**: 2️⃣

**Структура страницы**:
```
<AuthLayoutMUI>
  <form>
    <EmailField readOnly={fromURL} />
    <PasswordFieldMUI />
    <SubmitButton />
    <BackToLoginLink />
  </form>
</AuthLayoutMUI>
<SuccessModal />
<ErrorModal />
```

**Что мигрировать**:
- AuthLayout → AuthLayoutMUI
- DarkPasswordInputField → PasswordFieldMUI
- Tailwind form → MUI form components
- Gradient button → MUI Button

**Что сохраняем** (НЕ ТРОГАТЬ):
- `useForm` с `recoverAccountSchema`
- `useAnonAuth` хук
- useEffect для извлечения email из URL params
- Логику onSubmit
- SuccessModal, ErrorModal
- Redirect логику после успеха

**Особенности**:
- Email field может быть pre-filled из URL params
- readOnly state для email field если из URL

##### **3.3. Reset Password** (2-3 часа)
**Приоритет**: 🟡 Средний  
**Порядок**: 3️⃣

**Структура страницы**:
```
<AuthLayoutMUI>
  {isValidatingToken ? (
    <LoadingState />
  ) : (
    <form>
      <PasswordFieldMUI label="Новый пароль" />
      <PasswordFieldMUI label="Подтвердите пароль" />
      <SubmitButton />
    </form>
  )}
</AuthLayoutMUI>
<ErrorModal />
<SuccessModal />
```

**Что мигрировать**:
- AuthLayout → AuthLayoutMUI
- Loading state → MUI CircularProgress
- Tailwind form → MUI form components
- Gradient button → MUI Button

**Что сохраняем** (НЕ ТРОГАТЬ):
- `useForm` с `resetPasswordSchema`
- Token extraction логика из URL (useEffect)
- Token validation state (`isValidatingToken`)
- `hasValidatedToken` ref для предотвращения повторной валидации
- URL cleaning логика (удаление токена из URL)
- fetch запрос к `/api/auth/reset-password`
- Error handling с specific error messages
- SuccessModal redirect логика

**Особенности**:
- Token из URL searchParams
- Async token validation
- Loading state во время валидации
- URL cleanup после извлечения токена

#### **Фаза 4: Миграция Login** (2-3 часа)

##### **4.1. Login Page** (2-3 часа)
**Приоритет**: 🟡 Средний  
**Порядок**: 4️⃣

**Структура страницы**:
```
<AuthLayoutMUI>
  <form>
    <EmailField />
    <PasswordFieldMUI />
    <SubmitButton />
  </form>
  <LinksSection>
    <RegisterLink />
    <ForgotPasswordLink />
  </LinksSection>
</AuthLayoutMUI>
<ErrorModal />
<QueueLimitModal />
```

**Что мигрировать**:
- AuthLayout → AuthLayoutMUI
- Tailwind form → MUI form components
- Gradient button → MUI Button
- Links → MUI Link

**Что сохраняем** (НЕ ТРОГАТЬ):
- `useForm` с `loginSchema`
- `useAnonAuth` хук с queue system
- `trackEvent()` вызовы (12 событий)
- Логику onSubmit
- ErrorModal, QueueLimitModal
- Redirect логику (/dashboard или redirect_to param)

**MUI компоненты**:
- TextField (email)
- PasswordFieldMUI (password)
- Button (submit)
- Link (register, forgot)
- Box/Stack (layout)

**Amplitude события** (сохраняем все 12):
- `auth_login_viewed`
- `auth_login_email_field_clicked`
- `auth_login_email_filled`
- `auth_login_password_field_clicked`
- `auth_login_password_filled`
- `auth_login_button_clicked`
- `auth_login_completed`
- `auth_login_failed`
- `auth_login_limit_returned`
- `auth_login_register_link_clicked`
- `auth_login_back_clicked`
- `auth_login_forgot_clicked`

**Особенности**:
- Queue system для rate limiting
- 2 типа модалок (error, queue limit)
- Redirect после успеха

#### **Фаза 5: Миграция Register (самая сложная)** (4-6 часов)

##### **5.1. Register Page** (4-6 часов)
**Приоритет**: 🔴 Высокий (самая сложная)  
**Порядок**: 5️⃣ (делаем последней)

**Структура страницы**:
```
<AuthLayoutMUI>
  <ProgressBarMUI currentStep={currentStep} totalSteps={3} />
  
  <StepTransitionMUI stepKey={currentStep} direction={direction}>
    {currentStep === 1 && (
      <Step1Form>
        <TextField label="Имя" />
        <NavigationButtons />
      </Step1Form>
    )}
    
    {currentStep === 2 && (
      <Step2Form>
        <TextField label="Email" />
        <NavigationButtons />
      </Step2Form>
    )}
    
    {currentStep === 3 && (
      <Step3Form>
        <PasswordFieldMUI label="Пароль" />
        <PasswordFieldMUI label="Подтверждение" />
        <Checkbox label="Согласие с политикой" />
        <NavigationButtons />
      </Step3Form>
    )}
  </StepTransitionMUI>
</AuthLayoutMUI>

<ErrorModal />
<SuccessModal />
<AlreadyRegisteredModal />
<QueueLimitModal />
```

**Что мигрировать**:
- AuthLayout → AuthLayoutMUI
- ProgressBar → ProgressBarMUI
- RegisterStepTransition → StepTransitionMUI
- Tailwind forms → MUI form components
- DarkPasswordInput → PasswordFieldMUI
- Checkboxes → MUI Checkbox
- Gradient buttons → MUI Button

**Что сохраняем** (НЕ ТРОГАТЬ):
- 3 отдельные формы: `step1Form`, `step2Form`, `step3Form`
- Validation schemas: `registerStep1Schema`, `registerStep2Schema`, `registerStep3Schema`, `registerFullSchema`
- State: `currentStep`, `direction`, `hasAttemptedSubmit`, `isStep3Mounted`
- Все useEffect хуки (очистка step3 формы, step tracking)
- Navigation логика: `handleNext()`, `handlePrev()`
- Submit логика: `handleRegisterSubmit()`
- `useAnonAuth` хук с `registerWithCSRF`
- Все 4 модальных окна
- Все Amplitude события (20+ событий)

**MUI компоненты**:
- ProgressBarMUI (custom)
- StepTransitionMUI (custom)
- TextField (name, email)
- PasswordFieldMUI (password, confirm)
- Checkbox (terms agreement)
- FormControlLabel (wrapper для checkbox)
- Button (navigation, submit)
- Link (terms, login)

**Amplitude события** (сохраняем все):
- `auth_register_viewed`
- `auth_register_step1_viewed`
- `auth_register_step1_name_field_clicked`
- `auth_register_step1_name_filled`
- `auth_register_step1_next_clicked`
- `auth_register_step1_failed`
- `auth_register_step2_viewed`
- `auth_register_step2_email_field_clicked`
- `auth_register_step2_email_filled`
- `auth_register_step2_next_clicked`
- `auth_register_step2_back_clicked`
- `auth_register_step3_viewed`
- `auth_register_step3_password_field_clicked`
- `auth_register_step3_confirm_field_clicked`
- `auth_register_step3_password_filled`
- `auth_register_step3_terms_toggled`
- `auth_register_step3_register_clicked`
- `auth_register_step3_back_clicked`
- `auth_register_completed`
- `auth_register_step3_failed`
- `auth_register_step3_limit_returned`
- `auth_register_back_clicked`
- `auth_register_login_link_clicked`

**Сложности**:
1. **Multi-step form coordination**: 3 отдельные формы с отдельной валидацией
2. **Animations**: Direction-aware slide transitions между шагами
3. **State management**: Синхронизация currentStep, direction, mounted state
4. **Step-specific validation modes**: onBlur для steps 1-2, onSubmit для step 3
5. **Form reset logic**: Очистка step3 формы при входе/выходе
6. **Error handling**: 4 типа модалок с different логикой
7. **Amplitude tracking**: 20+ событий для детальной аналитики

#### **Фаза 6: Cleanup и финализация** (1-2 часа)

**Что делаем**:
1. Проверяем где используются старые компоненты:
   ```bash
   grep -r "AuthLayout" src/app/
   grep -r "DarkPasswordInput" src/app/
   grep -r "ProgressBar" src/app/
   ```

2. Удаляем старые Tailwind компоненты:
   - ❌ `src/components/auth/AuthLayout.tsx`
   - ❌ `src/components/auth/DarkPasswordInput.tsx`
   - ❌ `src/components/auth/DarkPasswordInputField.tsx`
   - ❌ `src/components/auth/ProgressBar.tsx`
   - ❌ `src/components/auth/RegisterStepTransition.tsx`

3. Обновляем barrel exports:
   ```typescript
   // src/components/auth/index.ts
   export { default as AuthLayoutMUI } from './AuthLayoutMUI'
   export { default as PasswordFieldMUI } from './PasswordFieldMUI'
   export { default as ProgressBarMUI } from './ProgressBarMUI'
   export { default as StepTransitionMUI } from './StepTransitionMUI'
   ```

4. Тестируем все страницы:
   - Desktop (1920px)
   - Tablet (768px)
   - Mobile (375px)
   - Все состояния (loading, error, success)
   - Все модальные окна
   - Все формы валидации

#### **Фаза 7: Документация** (30 минут)

**Что обновляем**:

1. **docs/redesign-state.md**:
   ```markdown
   ### Аутентификация
   **Статус**: ✅ Завершено - все страницы мигрированы на MUI7
   **Дата завершения**: [дата]
   
   **Страницы на MUI7** (продакшн-готовы):
   - ✅ `/login` - Страница входа
   - ✅ `/register` - Многошаговая регистрация (3 шага)
   - ✅ `/forgot-password` - Восстановление пароля
   - ✅ `/reset-password` - Сброс пароля
   - ✅ `/recover-account` - Восстановление аккаунта
   
   **Созданные MUI7 компоненты** (`src/components/auth/`):
   - ✅ `AuthLayoutMUI` - Layout wrapper с orange градиентами
   - ✅ `PasswordFieldMUI` - Password field с show/hide toggle
   - ✅ `ProgressBarMUI` - Step indicator для multi-step forms
   - ✅ `StepTransitionMUI` - Slide transitions между шагами
   
   **Удалённые Tailwind компоненты**:
   - ❌ `AuthLayout.tsx`
   - ❌ `DarkPasswordInput.tsx`
   - ❌ `DarkPasswordInputField.tsx`
   - ❌ `ProgressBar.tsx`
   - ❌ `RegisterStepTransition.tsx`
   
   **Технические детали**:
   - ✅ MUI7: TextField, Button, Checkbox, FormControlLabel, Stepper
   - ✅ Orange theme вместо cyan-blue
   - ✅ Radial gradient backgrounds как на главной
   - ✅ Все формы: React Hook Form + Zod validation
   - ✅ Сохранена вся бизнес-логика и Amplitude аналитика
   - ✅ useAnonAuth hook с CSRF защитой
   - ✅ Queue system для rate limiting
   - ✅ 4 типа модалок: Error, Success, QueueLimit, AlreadyRegistered
   ```

2. **docs/components.md** (новая секция):
   ```markdown
   ## 🔐 Auth компоненты (MUI7)
   
   ### `AuthLayoutMUI.tsx` ✅
   **Назначение**: Wrapper layout для всех страниц авторизации
   **Стили**: Radial gradient background (orange + white), back button, orange gradient title
   
   ### `PasswordFieldMUI.tsx` ✅
   **Назначение**: Password field с show/hide toggle
   **Стили**: Dark theme, orange focus ring, eye icon toggle
   
   ### `ProgressBarMUI.tsx` ✅
   **Назначение**: Step indicator для multi-step forms
   **Стили**: Orange active step, checkmarks для completed
   
   ### `StepTransitionMUI.tsx` ✅
   **Назначение**: Slide transitions для шагов
   **Стили**: Direction-aware animations (forward/backward)
   ```

---

## ✅ Чеклист сохранения бизнес-логики

### Для каждой страницы ОБЯЗАТЕЛЬНО проверить:

- [ ] **React Hook Form**: Все `useForm` хуки с правильными schemas
- [ ] **Zod validation**: Все schemas импортированы и используются
- [ ] **useAnonAuth**: Хук инициализирован с onError/onSuccess callbacks
- [ ] **Amplitude tracking**: ВСЕ trackEvent вызовы сохранены с параметрами
- [ ] **State management**: Все useState/useEffect хуки сохранены
- [ ] **API calls**: Все fetch запросы и их обработка
- [ ] **Модальные окна**: Все модалки с правильными state и handlers
- [ ] **Navigation**: Все redirects и router.push вызовы
- [ ] **Loading states**: Все isLoading состояния и disabled кнопки
- [ ] **Error handling**: try/catch блоки и error обработчики
- [ ] **URL params**: Извлечение и использование searchParams

### Register page дополнительно:

- [ ] **3 формы**: step1Form, step2Form, step3Form со своими schemas
- [ ] **Step state**: currentStep, direction, hasAttemptedSubmit, isStep3Mounted
- [ ] **Navigation**: handleNext, handlePrev с validation logic
- [ ] **Submit**: handleRegisterSubmit с full data collection
- [ ] **Form reset**: useEffect для очистки step3 при монтировании
- [ ] **Animations**: Direction-aware transitions сохранены
- [ ] **4 модалки**: Error, Success, AlreadyRegistered, QueueLimit
- [ ] **20+ событий**: Все Amplitude tracking events

---

## 🎨 Дизайн требования

### Цвета (строгое соответствие):

**Background**:
- Main: `#0E0E11` (--color-brand-bg)
- Card: `#18181B` (--color-brand-card)
- Input: `#141416` (--color-brand-input)

**Accent**:
- Primary: `#FA3600` (--color-brand-primary) - используем вместо cyan
- Secondary: rgb(251, 146, 60) - для градиентов

**Gradients**:
```typescript
// Title gradient (orange вместо cyan-blue)
background: 'linear-gradient(90deg, var(--color-brand-primary), rgb(251, 146, 60))'

// Button gradient
background: 'linear-gradient(90deg, var(--color-brand-primary), rgb(251, 146, 60))'

// Radial background (как на главной)
<Box sx={{
  position: 'absolute',
  inset: 0,
  background: 'radial-gradient(circle at 25% 25%, rgba(250, 54, 0, 0.08), transparent 50%)',
  filter: 'blur(128px)',
}} />
```

### Typography:
- Font: Inter (с кириллицей)
- Title: 2.5rem (xs), 3.5rem (md)
- Subtitle: 1rem, color: rgb(148, 163, 184)

### Spacing:
- Container padding: 16px (xs), 24px (md)
- Form fields gap: 24px
- Button height: 48px
- Border radius: 8px

### States:
- **Focus**: orange ring (2px)
- **Hover**: orange border (0.5 opacity)
- **Error**: red border + helper text
- **Disabled**: 0.5 opacity

---

## 📋 Tailwind → MUI Component Mapping

| Tailwind Pattern | MUI Component | Props |
|------------------|---------------|-------|
| `bg-slate-700/50 border border-slate-600` | TextField | `sx={{ backgroundColor: 'var(--color-brand-input)' }}` |
| `focus:ring-2 focus:ring-cyan-400` | TextField | `sx={{ '&.Mui-focused': { borderColor: 'var(--color-brand-primary)' }}}` |
| `bg-gradient-to-r from-cyan-600 to-blue-600` | Button | `sx={{ background: 'linear-gradient(90deg, var(--color-brand-primary), rgb(251, 146, 60))' }}` |
| `text-cyan-400 hover:text-cyan-300` | Link/Button | `sx={{ color: 'var(--color-brand-primary)', '&:hover': { color: 'rgb(251, 146, 60)' }}}` |
| `space-y-4` | Stack | `spacing={3}` |
| `disabled:opacity-50 disabled:cursor-not-allowed` | Button | `disabled={isLoading}` (MUI handles styling) |

---

## 🔒 Критические ограничения

### ❌ ЗАПРЕЩЕНО ИЗМЕНЯТЬ:

1. **Бизнес-логика**:
   - Все `useState`, `useEffect`, `useCallback` хуки
   - Все функции обработчики (onSubmit, handleNext, handlePrev)
   - Validation logic и schemas
   - State management логику

2. **API & Auth**:
   - `useAnonAuth` хук и все его callbacks
   - fetch запросы и их endpoints
   - CSRF токены и защита
   - Queue system логику

3. **Аналитика**:
   - Amplitude trackEvent вызовы
   - Параметры событий
   - Timing tracking

4. **Модальные окна**:
   - ErrorModal, SuccessModal, QueueLimitModal, AlreadyRegisteredModal
   - Их state и handlers
   - Логику показа/скрытия

5. **Валидация**:
   - Zod schemas из `@/lib/validations/auth`
   - Validation modes (onChange, onBlur, onSubmit)
   - Error messages

### ✅ РАЗРЕШЕНО ИЗМЕНЯТЬ:

1. **Визуальное представление**:
   - Tailwind classes → MUI sx prop
   - Cyan-blue colors → Orange colors
   - Background gradients
   - Spacing и layout

2. **Структура JSX**:
   - Элементы обёрток (div → Box)
   - Class-based styling → sx prop styling
   - Добавление MUI компонентов (Stack, Container)

3. **Компоненты**:
   - AuthLayout → AuthLayoutMUI
   - DarkPasswordInput → PasswordFieldMUI
   - Progress/Transition компоненты

---

## 🧪 Тестирование

### Для каждой страницы:

1. **Functional testing**:
   - [ ] Все поля принимают ввод
   - [ ] Validation работает (показывает ошибки)
   - [ ] Submit кнопка работает
   - [ ] Loading state отображается
   - [ ] Success/Error модалки показываются
   - [ ] Redirects работают

2. **Visual testing**:
   - [ ] Desktop (1920px) - layout корректный
   - [ ] Tablet (768px) - адаптивность работает
   - [ ] Mobile (375px) - все элементы доступны
   - [ ] Orange theme применён везде
   - [ ] Radial gradient background виден

3. **Interaction testing**:
   - [ ] Tab navigation работает
   - [ ] Enter для submit работает
   - [ ] Back button работает
   - [ ] Links кликабельны

4. **Register page дополнительно**:
   - [ ] Step transitions плавные
   - [ ] Progress bar обновляется
   - [ ] Next/Prev кнопки работают
   - [ ] Forms сохраняют данные между шагами
   - [ ] Step3 form очищается корректно

---

## 📦 Deliverables

По завершению миграции:

1. **Код**:
   - ✅ 5 страниц мигрированы на MUI7
   - ✅ 4 новых MUI компонента созданы
   - ✅ Barrel exports обновлены
   - ✅ Старые Tailwind компоненты удалены

2. **Документация**:
   - ✅ `docs/redesign-state.md` обновлён (секция Auth)
   - ✅ `docs/components.md` обновлён (Auth компоненты)
   - ✅ `docs/auth-migration-plan.md` завершён (этот файл)

3. **Git commits**:
   ```bash
   git commit -m "feat(auth): create AuthLayoutMUI with orange gradients"
   git commit -m "feat(auth): create PasswordFieldMUI, ProgressBarMUI, StepTransitionMUI"
   git commit -m "feat(auth): migrate forgot-password page to MUI7"
   git commit -m "feat(auth): migrate recover-account page to MUI7"
   git commit -m "feat(auth): migrate reset-password page to MUI7"
   git commit -m "feat(auth): migrate login page to MUI7"
   git commit -m "feat(auth): migrate register page to MUI7 (multi-step with animations)"
   git commit -m "refactor(auth): remove old Tailwind components, update barrel exports"
   git commit -m "docs(auth): update redesign-state.md and components.md for auth migration"
   ```

4. **Тестирование**:
   - ✅ Все страницы протестированы на 3 breakpoints
   - ✅ Все формы валидируются корректно
   - ✅ Все Amplitude события работают
   - ✅ Все модалки показываются правильно

---

## 🚦 Порядок выполнения (рекомендуемый)

1. **Неделя 1 - Фундамент** (3-4 часа):
   - Фаза 1: AuthLayoutMUI (1 час)
   - Фаза 2: Auth MUI компоненты (2 часа)
   - Тестирование компонентов в Storybook/изоляции

2. **Неделя 2 - Простые страницы** (4-5 часов):
   - Фаза 3.1: Forgot Password (1-1.5 часа)
   - Фаза 3.2: Recover Account (1.5-2 часа)
   - Фаза 3.3: Reset Password (2-3 часа)
   - Тестирование всех 3 страниц

3. **Неделя 3 - Средние и сложные** (6-9 часов):
   - Фаза 4: Login (2-3 часа)
   - Фаза 5: Register (4-6 часов)
   - Интенсивное тестирование Register page

4. **Неделя 4 - Финализация** (2-3 часа):
   - Фаза 6: Cleanup (1-2 часа)
   - Фаза 7: Документация (30 минут)
   - Финальное тестирование всех страниц

**Итого**: 15-21 час (3-4 недели при работе по 5-7 часов в неделю)

---

## 💡 Best Practices

### При миграции каждой страницы:

1. **Читаем код полностью** перед изменениями
2. **Составляем список всех хуков** и их зависимостей
3. **Копируем в комментарий** все trackEvent вызовы
4. **Проверяем docs/components.md** на переиспользуемые компоненты
5. **Меняем только визуал**, логику копируем as-is
6. **Тестируем каждую страницу** перед переходом к следующей
7. **Коммитим после каждой страницы** с детальным описанием

### Частые ошибки (избегаем):

- ❌ Изменение validation schemas
- ❌ Удаление Amplitude событий
- ❌ Изменение state management логики
- ❌ Переименование API endpoints
- ❌ Изменение redirect paths
- ❌ Удаление модальных окон
- ❌ Изменение CSRF logic

---

**Автор**: AI Coding Agent  
**Версия**: 1.0  
**Последнее обновление**: 2 января 2026
