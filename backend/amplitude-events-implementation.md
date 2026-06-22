# Amplitude Analytics - Полная документация по событиям

## Обзор
Документация описывает внедрение Amplitude Analytics в проект с полной типизацией событий.

## Архитектура

### Утилита аналитики
**Файл:** `/src/lib/analytics/amplitude.ts`

**Функции:**
- `trackEvent(eventName, properties)` - отправка события
- `setUserId(userId)` - установка ID пользователя
- `setUserProperties(properties)` - установка свойств пользователя

**Особенности:**
- Использует глобальный `window.amplitude` (загружается через `AmplitudeProvider`)
- Строгая TypeScript типизация всех событий и свойств
- Console logging для отладки
- Graceful degradation при отсутствии Amplitude

### Инициализация
**Файл:** `/src/components/AmplitudeProvider.tsx`  
Подключен в `/src/app/layout.tsx`

---

## Категории событий

### 1. Маркетинг (mrk_*)

#### Главная страница

**mrk_page_viewed**  
Файл: `src/app/page.tsx`  
Когда: Открыта главная страница  
```typescript
{
  page_path: '/',
  page_title: 'Главная'
}
```

**mrk_cta_clicked**  
Файлы: Hero.tsx, SecretWeapon.tsx, FinalCTA.tsx  
Когда: Клик по CTA-кнопкам  
```typescript
{
  cta_id: string,        // 'hero_start_free', 'secret_weapon_start', etc
  cta_label: string,     // 'Начать бесплатно', 'Начать'
  section: string,       // 'hero', 'secret_weapon', 'final_cta'
  destination_path: '/register'
}
```

#### Блог

**mrk_blog_clicked**  
Файл: `src/components/home/Header.tsx`  
Когда: Клик по "Блог" в хедере  
```typescript
{
  element: 'header_blog_link',
  from_path: string,
  to_path: '/blog'
}
```

**mrk_blog_viewed**  
Файл: `src/app/blog/page.tsx`  
Когда: Открыта страница списка статей  
```typescript
{
  page_path: '/blog',
  page_title: 'Блог'
}
```

**mrk_blog_article_clicked**  
Файл: `src/components/blog/BlogCard.tsx`  
Когда: Клик по карточке статьи  
```typescript
{
  article_title: string
}
```

**mrk_blog_detail_viewed**  
Файл: `src/app/blog/[slug]/page.tsx`  
Когда: Открыта страница статьи  
```typescript
{
  article_title: string,
  page_path: string,      // '/blog/slug'
  page_title: string
}
```

**mrk_blog_detail_cta_clicked**  
Файл: `src/components/blog/BlogDetailCTA.tsx`  
Когда: Клик по CTA внутри статьи  
```typescript
{
  cta_label: string,
  section: 'blog_detail_cta',
  article_title: string,
  destination_path: string
}
```

**mrk_blog_related_clicked**  
Файл: `src/components/blog/RelatedArticles.tsx`  
Когда: Клик по похожей статье  
```typescript
{
  source_article_title: string,
  target_article_title: string
}
```

**mrk_blog_back_clicked**  
Файл: `src/app/blog/[slug]/page.tsx`  
Когда: Клик по кнопке "Назад"  
```typescript
{
  from_path: string,      // '/blog/slug'
  to_path: '/blog',
  article_title: string
}
```

---

### 2. Аутентификация (auth_*)

#### Хедер

**auth_login_clicked**  
Файл: `src/components/home/Header.tsx`  
Когда: Клик по "Войти" в хедере  
```typescript
{
  element: 'header_login',
  from_path: string,
  to_path: '/login'
}
```

**auth_register_clicked**  
Файл: `src/components/home/Header.tsx`  
Когда: Клик по "Регистрация" в хедере  
```typescript
{
  element: 'header_register',
  from_path: string,
  to_path: '/register'
}
```

---

#### Страница Login

**auth_login_viewed**  
Файл: `src/app/login/page.tsx`  
Когда: Открыта страница входа  
```typescript
{
  page_path: '/login',
  page_title: 'Вход'
}
```

**auth_login_email_filled**  
Файл: `src/app/login/page.tsx`  
Когда: Введен email  
```typescript
{
  field_name: 'email',
  input_value: string
}
```

**auth_login_password_filled**  
Файл: `src/app/login/page.tsx`  
Когда: Введен пароль (значение не передается)  
```typescript
{
  field_name: 'password',
  input_length: number
}
```

**auth_login_submitted**  
Файл: `src/app/login/page.tsx`  
Когда: Клик по "Войти"  
```typescript
{
  button_id: 'login_submit'
}
```

**auth_login_failed**  
Файл: `src/app/login/page.tsx`  
Когда: Ошибка входа  
```typescript
{
  error: string,
  error_type: string
}
```

**auth_login_completed**  
Файл: `src/app/login/page.tsx`  
Когда: Успешный вход  
```typescript
{
  method: 'password'
}
```

**auth_login_back_clicked**  
Файл: `src/app/login/page.tsx` + `AuthLayout`  
Когда: Клик по "На главную"  
```typescript
{
  from_path: '/login',
  to_path: '/'
}
```

**auth_login_forgot_clicked**  
Файл: `src/app/login/page.tsx`  
Когда: Клик по "Забыли пароль?"  
```typescript
{
  from_path: '/login',
  to_path: '/forgot-password'
}
```

**auth_login_register_clicked**  
Файл: `src/app/login/page.tsx`  
Когда: Клик по "Зарегистрироваться"  
```typescript
{
  from_path: '/login',
  to_path: '/register'
}
```

---

#### Регистрация - Шаг 1

**auth_register_step1_viewed**  
Файл: `src/app/register/page.tsx`  
Когда: Открыт первый шаг регистрации  
```typescript
{
  page_path: '/register',
  page_title: 'Давайте знакомиться'
}
```

**auth_register_step1_name_field_clicked**  
Файл: `src/app/register/page.tsx`  
Когда: Фокус в поле "Ваше имя"  
```typescript
{
  field_name: 'name'
}
```

**auth_register_step1_name_filled**  
Файл: `src/app/register/page.tsx`  
Когда: Введено имя  
```typescript
{
  field_name: 'name',
  input_value: string
}
```

**auth_register_step1_next_clicked**  
Файл: `src/app/register/page.tsx`  
Когда: Клик по "Далее"  
```typescript
{
  from_step: 1,
  to_step: 2
}
```

**auth_register_step1_login_clicked**  
Файл: `src/app/register/page.tsx`  
Когда: Клик по "Войти" на шаге 1  
```typescript
{
  from_step: 1,
  to_path: '/login'
}
```

**auth_register_step1_home_clicked**  
Файл: `src/app/register/page.tsx` + `AuthLayout`  
Когда: Клик по "На главную" на шаге 1  
```typescript
{
  from_step: 1,
  to_path: '/'
}
```

**auth_register_step1_failed**  
Файл: `src/app/register/page.tsx`  
Когда: Ошибка валидации на шаге 1  
```typescript
{
  error: string,
  error_type: string
}
```

---

#### Регистрация - Шаг 2

**auth_register_step2_viewed**  
Файл: `src/app/register/page.tsx`  
Когда: Открыт второй шаг регистрации  
```typescript
{
  page_path: '/register',
  page_title: 'Ваш email'
}
```

**auth_register_step2_email_field_clicked**  
Файл: `src/app/register/page.tsx`  
Когда: Фокус в поле "Email"  
```typescript
{
  field_name: 'email'
}
```

**auth_register_step2_email_filled**  
Файл: `src/app/register/page.tsx`  
Когда: Введен email  
```typescript
{
  field_name: 'email',
  input_value: string
}
```

**auth_register_step2_next_clicked**  
Файл: `src/app/register/page.tsx`  
Когда: Клик по "Далее" на шаге 2  
```typescript
{
  from_step: 2,
  to_step: 3
}
```

**auth_register_step2_back_clicked**  
Файл: `src/app/register/page.tsx`  
Когда: Клик по "Назад" к шагу 1  
```typescript
{
  from_step: 2,
  to_step: 1
}
```

**auth_register_step2_login_clicked**  
Файл: `src/app/register/page.tsx`  
Когда: Клик по "Войти" на шаге 2  
```typescript
{
  from_step: 2,
  to_path: '/login'
}
```

**auth_register_step2_home_clicked**  
Файл: `src/app/register/page.tsx` + `AuthLayout`  
Когда: Клик по "На главную" на шаге 2  
```typescript
{
  from_step: 2,
  to_path: '/'
}
```

---

#### Регистрация - Шаг 3

**auth_register_step3_viewed**  
Файл: `src/app/register/page.tsx`  
Когда: Открыт третий шаг регистрации  
```typescript
{
  page_path: '/register',
  page_title: 'Пароль и согласие'
}
```

**auth_register_step3_password_field_clicked**  
Файл: `src/app/register/page.tsx`  
Когда: Фокус в поле "Пароль"  
```typescript
{
  field_name: 'password'
}
```

**auth_register_step3_password_repeat_field_clicked**  
Файл: `src/app/register/page.tsx`  
Когда: Фокус в поле "Повторите пароль"  
```typescript
{
  field_name: 'password_repeat'
}
```

**auth_register_step3_consent_enabled**  
Файл: `src/app/register/page.tsx`  
Когда: Включен чекбокс согласия  
```typescript
{
  checkbox_id: 'personal_data_consent',
  value: true
}
```

**auth_register_step3_consent_disabled**  
Файл: `src/app/register/page.tsx`  
Когда: Выключен чекбокс согласия  
```typescript
{
  checkbox_id: 'personal_data_consent',
  value: false
}
```

**auth_register_step3_register_clicked**  
Файл: `src/app/register/page.tsx`  
Когда: Клик по "Зарегистрироваться"  
```typescript
{
  button_id: 'register_submit'
}
```

**auth_register_step3_failed**  
Файл: `src/app/register/page.tsx`  
Когда: Ошибка регистрации  
```typescript
{
  error: string,
  error_type: string
}
```

**auth_register_step3_limit_returned**  
Файл: `src/app/register/page.tsx`  
Когда: Лимит регистраций  
```typescript
{
  limit_type: 'registration_cap',
  message?: string
}
```

**auth_register_completed**  
Файл: `src/app/register/page.tsx`  
Когда: Регистрация завершена  
```typescript
{
  flow: 'multistep'
}
```

**auth_register_step3_back_clicked**  
Файл: `src/app/register/page.tsx`  
Когда: Клик по "Назад" к шагу 2  
```typescript
{
  from_step: 3,
  to_step: 2
}
```

**auth_register_step3_login_clicked**  
Файл: `src/app/register/page.tsx`  
Когда: Клик по "Войти" на шаге 3  
```typescript
{
  from_step: 3,
  to_path: '/login'
}
```

**auth_register_step3_home_clicked**  
Файл: `src/app/register/page.tsx` + `AuthLayout`  
Когда: Клик по "На главную" на шаге 3  
```typescript
{
  from_step: 3,
  to_path: '/'
}
```

---

#### Забыли пароль

**auth_forgot_viewed**  
Файл: `src/app/forgot-password/page.tsx`  
Когда: Открыта страница восстановления пароля  
```typescript
{
  page_path: '/forgot-password',
  page_title: 'Забыли пароль'
}
```

**auth_forgot_email_field_clicked**  
Файл: `src/app/forgot-password/page.tsx`  
Когда: Фокус в поле "Email"  
```typescript
{
  field_name: 'email'
}
```

**auth_forgot_email_filled**  
Файл: `src/app/forgot-password/page.tsx`  
Когда: Введен email  
```typescript
{
  field_name: 'email',
  input_value: string
}
```

**auth_forgot_send_link_clicked**  
Файл: `src/app/forgot-password/page.tsx`  
Когда: Клик по "Отправить ссылку"  
```typescript
{
  button_id: 'forgot_send_link'
}
```

**auth_forgot_back_clicked**  
Файл: `src/app/forgot-password/page.tsx` + `AuthLayout`  
Когда: Клик по "На главную"  
```typescript
{
  from_path: '/forgot-password',
  to_path: '/'
}
```

**auth_forgot_return_to_login_clicked**  
Файл: `src/app/forgot-password/page.tsx`  
Когда: Клик по "Вернуться ко входу"  
```typescript
{
  from_path: '/forgot-password',
  to_path: '/login'
}
```

---

## Добавление новых событий

### 1. Добавить тип события
В `/src/lib/analytics/amplitude.ts`:
```typescript
export type AmplitudeEventType =
  | 'existing_event'
  | 'your_new_event'
```

### 2. Создать интерфейс свойств
```typescript
export interface YourNewEventProperties {
  property_1: string
  property_2: number
}
```

### 3. Добавить в Union Type
```typescript
export type AmplitudeEventProperties =
  | ExistingProperties
  | YourNewEventProperties
```

### 4. Использовать в компоненте
```typescript
import { trackEvent } from '@/lib/analytics/amplitude'

trackEvent('your_new_event', {
  property_1: 'value',
  property_2: 123
})
```

---

### 3. Дашборд (dash_*)

События дашборда пользователя.

#### Просмотр дашборда

**dash_dashboard_viewed**
File: `src/app/dashboard/page.tsx`
Когда: При загрузке страницы дашборда после успешной авторизации
```typescript
{
  page_path: string,    // '/dashboard'
  page_title: string    // 'Дашборд'
}
```

#### Кебаб-меню профиля

**dash_profile_kebab_opened**
File: `src/components/dashboard/ui/KebabMenu.tsx`
Когда: При открытии кебаб-меню профиля (троеточие)
```typescript
{
  section: 'profile_block'
}
```

**dash_profile_password_change_clicked**
File: `src/components/dashboard/ui/KebabMenu.tsx`
Когда: При клике на пункт "Сменить пароль" в кебаб-меню
```typescript
{
  section: 'profile_block'
}
```

**dash_profile_account_delete_clicked**
File: `src/components/dashboard/ui/KebabMenu.tsx`
Когда: При клике на пункт "Удалить аккаунт" в кебаб-меню
```typescript
{
  section: 'profile_block'
}
```

#### Модалка смены пароля

**dash_password_change_modal_opened**
File: `src/components/dashboard/modals/ChangePasswordModal.tsx`
Когда: При открытии модального окна смены пароля
```typescript
{
  modal: 'password_change'
}
```

**dash_password_current_field_clicked**
File: `src/components/dashboard/tools/ChangePasswordForm.tsx`
Когда: При фокусе в поле "Текущий пароль"
```typescript
{
  field_name: 'current_password'
}
```

**dash_password_current_filled**
File: `src/components/dashboard/tools/ChangePasswordForm.tsx`
Когда: При заполнении поля "Текущий пароль"
```typescript
{
  field_name: 'current_password',
  input_length: number
}
```

**dash_password_new_field_clicked**
File: `src/components/dashboard/tools/ChangePasswordForm.tsx`
Когда: При фокусе в поле "Новый пароль"
```typescript
{
  field_name: 'new_password'
}
```

**dash_password_new_filled**
File: `src/components/dashboard/tools/ChangePasswordForm.tsx`
Когда: При заполнении поля "Новый пароль"
```typescript
{
  field_name: 'new_password',
  input_length: number
}
```

**dash_password_confirm_field_clicked**
File: `src/components/dashboard/tools/ChangePasswordForm.tsx`
Когда: При фокусе в поле "Подтвердите новый пароль"
```typescript
{
  field_name: 'confirm_password'
}
```

**dash_password_confirm_filled**
File: `src/components/dashboard/tools/ChangePasswordForm.tsx`
Когда: При заполнении поля "Подтвердите пароль"
```typescript
{
  field_name: 'confirm_password',
  input_length: number
}
```

**dash_password_change_submit_clicked**
File: `src/components/dashboard/tools/ChangePasswordForm.tsx`
Когда: При клике на кнопку "Изменить пароль"
```typescript
{
  button_id: 'password_change_submit'
}
```

**dash_password_change_cancel_clicked**
File: `src/components/dashboard/tools/ChangePasswordForm.tsx`
Когда: При клике на кнопку "Отмена" в форме смены пароля
```typescript
{
  button_id: 'password_change_cancel'
}
```

**dash_password_change_completed**
File: `src/components/dashboard/modals/ChangePasswordModal.tsx`
Когда: При успешной смене пароля
```typescript
{
  result: 'success'
}
```

**dash_password_change_failed**
File: `src/components/dashboard/modals/ChangePasswordModal.tsx`
Когда: При ошибке смены пароля
```typescript
{
  result: 'error',
  error: string,
  error_type: string
}
```

**dash_password_change_modal_closed**
File: `src/components/dashboard/modals/ChangePasswordModal.tsx`
Когда: При закрытии модального окна смены пароля
```typescript
{
  modal: 'password_change',
  close_reason: 'close_icon'
}
```

#### Модалка удаления аккаунта

**dash_account_delete_modal_opened**
File: `src/components/dashboard/modals/DeleteAccountModal.tsx`
Когда: При открытии модального окна удаления аккаунта
```typescript
{
  modal: 'account_delete'
}
```

**dash_account_delete_password_field_clicked**
File: `src/components/dashboard/modals/DeleteAccountModal.tsx`
Когда: При фокусе в поле "Подтвердите пароль для удаления аккаунта"
```typescript
{
  field_name: 'confirm_password'
}
```

**dash_account_delete_password_filled**
File: `src/components/dashboard/modals/DeleteAccountModal.tsx`
Когда: При заполнении поля "Пароль для подтверждения"
```typescript
{
  field_name: 'confirm_password',
  input_length: number
}
```

**dash_account_delete_reason_field_clicked**
File: `src/components/dashboard/modals/DeleteAccountModal.tsx`
Когда: При фокусе в поле "Причина удаления"
```typescript
{
  field_name: 'delete_reason'
}
```

**dash_account_delete_reason_filled**
File: `src/components/dashboard/modals/DeleteAccountModal.tsx`
Когда: При заполнении поля "Причина удаления"
```typescript
{
  field_name: 'delete_reason',
  input_value: string
}
```

**dash_account_delete_submit_clicked**
File: `src/components/dashboard/modals/DeleteAccountModal.tsx`
Когда: При клике на кнопку "Удалить аккаунт"
```typescript
{
  button_id: 'account_delete_submit'
}
```

**dash_account_delete_cancel_clicked**
File: `src/components/dashboard/modals/DeleteAccountModal.tsx`
Когда: При клике на кнопку "Отмена" в модалке удаления
```typescript
{
  button_id: 'account_delete_cancel'
}
```

**dash_account_delete_completed**
File: `src/components/dashboard/modals/DeleteAccountModal.tsx`
Когда: При успешном удалении аккаунта
```typescript
{
  result: 'success'
}
```

**dash_account_delete_failed**
File: `src/components/dashboard/modals/DeleteAccountModal.tsx`
Когда: При ошибке удаления аккаунта
```typescript
{
  result: 'error',
  error: string,
  error_type: string
}
```

**dash_account_delete_modal_closed**
File: `src/components/dashboard/modals/DeleteAccountModal.tsx`
Когда: При закрытии модального окна удаления аккаунта
```typescript
{
  modal: 'account_delete',
  close_reason: 'close_icon'
}
```

#### Вкладка «Резюме и профиль»

**dash_profile_tab_clicked**
File: `src/app/dashboard/page.tsx`
Когда: При клике на вкладку «Резюме и профиль»
```typescript
{
  tab_name: 'Резюме и профиль',
  from_tab: string,
  to_tab: 'profile'
}
```

#### Блок «Информация о себе»

**dash_profile_name_field_clicked**
File: `src/components/dashboard/profile/PersonalInfo.tsx`
Когда: При фокусе в поле «Ваше имя»
```typescript
{
  field_name: 'name'
}
```

**dash_profile_experience_field_clicked**
File: `src/components/dashboard/profile/PersonalInfo.tsx`
Когда: При фокусе в поле «Опишите здесь ваш опыт работы своими словами»
```typescript
{
  field_name: 'experience_description'
}
```

**dash_profile_save_clicked**
File: `src/components/dashboard/profile/PersonalInfo.tsx`
Когда: При клике на кнопку «Сохранить профиль»
```typescript
{
  button_id: 'save_profile'
}
```

**dash_profile_save_completed**
File: `src/components/dashboard/profile/PersonalInfo.tsx`
Когда: При успешном сохранении профиля
```typescript
{
  result: 'success'
}
```

**dash_profile_save_failed**
File: `src/components/dashboard/profile/PersonalInfo.tsx`
Когда: При ошибке сохранения профиля
```typescript
{
  result: 'error',
  error: string,
  error_type: string
}
```

#### Блок «Резюме»

**dash_resume_upload_clicked**
File: `src/components/dashboard/profile/ResumeUpload.tsx`
Когда: При клике на кнопку «Выберите файл»
```typescript
{
  button_id: 'resume_upload'
}
```

**dash_resume_uploaded**
File: `src/app/dashboard/page.tsx`
Когда: При успешной загрузке файла резюме
```typescript
{
  result: 'success'
}
```

**dash_resume_upload_failed**
File: `src/app/dashboard/page.tsx`
Когда: При ошибке загрузки файла резюме
```typescript
{
  result: 'error',
  error: string,
  error_type: string
}
```

**dash_resume_download_clicked**
File: `src/components/dashboard/profile/ResumeUpload.tsx`
Когда: При клике на кнопку «Скачать»
```typescript
{
  button_id: 'resume_download'
}
```

**dash_resume_download_completed**
File: `src/app/dashboard/page.tsx`
Когда: При успешном скачивании резюме
```typescript
{
  result: 'success'
}
```

**dash_resume_download_failed**
File: `src/app/dashboard/page.tsx`
Когда: При ошибке скачивания резюме
```typescript
{
  result: 'error',
  error: string,
  error_type: string
}
```

**dash_resume_replace_clicked**
File: `src/components/dashboard/profile/ResumeUpload.tsx`
Когда: При клике на кнопку «Заменить»
```typescript
{
  button_id: 'resume_replace'
}
```

**dash_resume_replaced**
File: `src/app/dashboard/page.tsx`
Когда: При успешной замене файла резюме
```typescript
{
  result: 'success'
}
```

**dash_resume_replace_failed**
File: `src/app/dashboard/page.tsx`
Когда: При ошибке замены файла резюме
```typescript
{
  result: 'error',
  error: string,
  error_type: string
}
```

**dash_resume_delete_clicked**
File: `src/components/dashboard/profile/ResumeUpload.tsx`
Когда: При клике на кнопку «Удалить»
```typescript
{
  button_id: 'resume_delete'
}
```

**dash_resume_deleted**
File: `src/app/dashboard/page.tsx`
Когда: При успешном удалении файла резюме
```typescript
{
  result: 'success'
}
```

**dash_resume_delete_failed**
File: `src/app/dashboard/page.tsx`
Когда: При ошибке удаления файла резюме
```typescript
{
  result: 'error',
  error: string,
  error_type: string
}
```

---

## Dashboard: Tab Navigation (Навигация по вкладкам)

**dash_new_interview_tab_clicked**
File: `src/app/dashboard/page.tsx`
Когда: При клике на вкладку "Новое интервью"
```typescript
{
  tab_name: 'Новое интервью',
  from_tab: string, // Предыдущая вкладка
  to_tab: 'new_interview'
}
```

**dash_my_interviews_tab_clicked**
File: `src/app/dashboard/page.tsx`
Когда: При клике на вкладку "Мои интервью"
```typescript
{
  tab_name: 'Мои интервью',
  from_tab: string, // Предыдущая вкладка
  to_tab: 'my_interviews'
}
```

**dash_past_interviews_tab_clicked**
File: `src/app/dashboard/page.tsx`
Когда: При клике на вкладку "Прошедшие интервью"
```typescript
{
  tab_name: 'Прошедшие интервью',
  from_tab: string, // Предыдущая вкладка
  to_tab: 'past_interviews'
}
```

**dash_logout_tab_clicked**
File: `src/app/dashboard/page.tsx`
Когда: При клике на вкладку "Выход"
```typescript
{
  tab_name: 'Выход',
  from_tab: string, // Предыдущая вкладка
  to_tab: 'logout'
}
```

---

## Dashboard: New Interview Form (Форма нового интервью)

**dash_new_interview_viewed**
File: `src/components/dashboard/interview/InterviewForm.tsx`
Когда: При отображении формы нового интервью
```typescript
{
  page_path: '/dashboard?tab=new_interview',
  page_title: 'Новое интервью'
}
```

**dash_new_interview_link_field_clicked**
File: `src/components/dashboard/interview/InterviewForm.tsx`
Когда: При клике на поле "Ссылка на вакансию"
```typescript
{
  field_name: 'job_link'
}
```

**dash_new_interview_link_filled**
File: `src/components/dashboard/interview/InterviewForm.tsx`
Когда: При изменении содержимого поля "Ссылка на вакансию"
```typescript
{
  field_name: 'job_link',
  is_filled: boolean // true если поле не пустое
}
```

**dash_new_interview_position_field_clicked**
File: `src/components/dashboard/interview/InterviewForm.tsx`
Когда: При клике на поле "Позиция"
```typescript
{
  field_name: 'position'
}
```

**dash_new_interview_position_filled**
File: `src/components/dashboard/interview/InterviewForm.tsx`
Когда: При изменении содержимого поля "Позиция"
```typescript
{
  field_name: 'position',
  is_filled: boolean // true если поле не пустое
}
```

**dash_new_interview_note_add_clicked**
File: `src/components/dashboard/interview/InterviewForm.tsx`
Когда: При клике на кнопку "Добавить памятку"
```typescript
{
  button_id: 'add_note'
}
```

**dash_new_interview_note_field_clicked**
File: `src/components/dashboard/interview/InterviewForm.tsx`
Когда: При клике на поле заметки
```typescript
{
  field_name: 'note',
  note_index: number // Индекс заметки (0-based)
}
```

**dash_new_interview_note_filled**
File: `src/components/dashboard/interview/InterviewForm.tsx`
Когда: При изменении содержимого поля заметки
```typescript
{
  field_name: 'note',
  note_index: number, // Индекс заметки (0-based)
  is_filled: boolean // true если поле не пустое
}
```

**dash_new_interview_note_delete_clicked**
File: `src/components/dashboard/interview/InterviewForm.tsx`
Когда: При клике на кнопку "Удалить" заметку
```typescript
{
  button_id: 'delete_note',
  note_index: number // Индекс удаляемой заметки (0-based)
}
```

**dash_new_interview_submit_clicked**
File: `src/components/dashboard/interview/InterviewForm.tsx`
Когда: При клике на кнопку "Перейти к интервью"
```typescript
{
  button_id: 'submit_interview'
}
```

**dash_new_interview_validation_completed**
File: `src/components/dashboard/interview/InterviewForm.tsx`
Когда: При успешной валидации формы
```typescript
{
  result: 'success'
}
```

**dash_new_interview_validation_failed**
File: `src/components/dashboard/interview/InterviewForm.tsx`
Когда: При ошибке валидации формы
```typescript
{
  result: 'error',
  error: string, // Сообщение об ошибке
  error_field?: string // Название поля с ошибкой (если применимо)
}
```

---

## Dashboard: My Interviews List (Список «Мои собеседования»)

**dash_my_interviews_new_clicked**
File: `src/app/dashboard/my-interviews/page.tsx`
Когда: Клик по кнопке "Новое собеседование"
```typescript
{
  button_id: 'new_interview'
}
```

**dash_my_interviews_create_modal_opened**
File: `src/app/dashboard/my-interviews/page.tsx`
Когда: Открыта модалка "Создать собеседование"
```typescript
{
  modal: 'create_interview'
}
```

**dash_my_interviews_create_modal_closed**
File: `src/app/dashboard/my-interviews/page.tsx`
Когда: Модалка создания закрыта
```typescript
{
  modal: 'create_interview',
  close_reason: 'close_icon' | 'escape' | 'cancel_button'
}
```

**dash_my_interviews_create_submit_clicked**
File: `src/app/dashboard/my-interviews/page.tsx`
Когда: Клик по кнопке "Создать"
```typescript
{
  button_id: 'create_submit'
}
```

**dash_my_interviews_create_completed**
File: `src/app/dashboard/my-interviews/page.tsx`
Когда: Создание собеседования успешно завершено
```typescript
{
  result: 'success',
  filled_fields: {
    job_url: boolean,
    stage: boolean,          // из дропдауна
    job_text: boolean,
    position_optional: boolean,
    company_optional: boolean
  }
}
```

**dash_my_interviews_create_failed**
File: `src/app/dashboard/my-interviews/page.tsx`
Когда: Ошибка при создании собеседования
```typescript
{
  result: 'error',
  filled_fields: {
    job_url: boolean,
    stage: boolean,
    job_text: boolean,
    position_optional: boolean,
    company_optional: boolean
  },
  error: string,
  error_type: string
}
```

**dash_my_interviews_item_clicked**
File: `src/app/dashboard/my-interviews/page.tsx`
Когда: Клик по карточке активного собеседования в списке
```typescript
{
  project_id: string
}
```

---

## Dashboard: My Interview Detail (Детальная страница собеседования)

**dash_my_interview_detail_viewed**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Открыта детальная страница собеседования
```typescript
{
  project_id: string,
  page_path: string, // '/dashboard/interviews/{id}'
  page_title: 'Собеседование'
}
```

### Удаление собеседования

**dash_my_interview_delete_clicked**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Клик по кнопке "Удалить собеседование"
```typescript
{
  project_id: string
}
```

**dash_my_interview_delete_modal_opened**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Открыта модалка удаления собеседования
```typescript
{
  modal: 'delete_interview',
  project_id: string
}
```

**dash_my_interview_delete_confirm_clicked**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Клик по кнопке "Да" в модалке удаления
```typescript
{
  project_id: string
}
```

**dash_my_interview_delete_cancel_clicked**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Клик по кнопке "Нет" в модалке удаления
```typescript
{
  project_id: string
}
```

**dash_my_interview_delete_completed**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Удаление собеседования успешно завершено
```typescript
{
  project_id: string,
  result: 'success'
}
```

**dash_my_interview_delete_failed**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Ошибка при удалении собеседования
```typescript
{
  project_id: string,
  result: 'error',
  error: string,
  error_type: string
}
```

### Редактирование собеседования

**dash_my_interview_edit_clicked**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Клик по кнопке "Редактировать"
```typescript
{
  project_id: string
}
```

**dash_my_interview_edit_modal_opened**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Открыта модалка редактирования собеседования
```typescript
{
  modal: 'edit_interview',
  project_id: string
}
```

**dash_my_interview_edit_save_clicked**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Клик по кнопке "Сохранить" в модалке редактирования
```typescript
{
  project_id: string
}
```

**dash_my_interview_edit_completed**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Редактирование собеседования успешно сохранено
```typescript
{
  project_id: string,
  result: 'success',
  changed_fields: string[]   // например ['stage','job_text']
}
```

**dash_my_interview_edit_failed**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Ошибка при сохранении изменений
```typescript
{
  project_id: string,
  result: 'error',
  changed_fields: string[],
  error: string,
  error_type: string
}
```

### Связанные интервью

**dash_my_interview_linked_open_clicked**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Клик по кнопке "Посмотреть связанные интервью"
```typescript
{
  project_id: string
}
```

**dash_my_interview_linked_modal_opened**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Открыта модалка со связанными интервью
```typescript
{
  modal: 'linked_sessions',
  project_id: string
}
```

**dash_my_interview_linked_session_clicked**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Клик по связанному интервью в модалке
```typescript
{
  project_id: string,
  session_id: string
}
```

**dash_my_interview_unlink_modal_opened**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Открыта модалка "Отвязать проект"
```typescript
{
  modal: 'unlink_session',
  project_id: string,
  session_id: string
}
```

**dash_my_interview_unlink_confirm_clicked**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Клик по кнопке "Отвязать"
```typescript
{
  project_id: string,
  session_id: string
}
```

**dash_my_interview_unlink_cancel_clicked**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Клик по кнопке "Отмена" в модалке отвязки
```typescript
{
  project_id: string,
  session_id: string
}
```

**dash_my_interview_unlink_completed**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Отвязка интервью успешно завершена
```typescript
{
  project_id: string,
  session_id: string,
  result: 'success'
}
```

**dash_my_interview_unlink_failed**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Ошибка при отвязке интервью
```typescript
{
  project_id: string,
  session_id: string,
  result: 'error',
  error: string,
  error_type: string
}
```

### Навигация из деталки

**dash_my_interview_back_clicked**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Клик по кнопке "Назад к списку"
```typescript
{
  from_path: string, // '/dashboard/interviews/{id}'
  to_path: '/dashboard/my-interviews',
  project_id: string
}
```

### Блок «Информация о вакансии» (сворачиваемый)

**dash_my_interview_job_block_opened**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Блок "Информация о вакансии" развёрнут
```typescript
{
  project_id: string,
  block: 'job_info'
}
```

**dash_my_interview_job_block_closed**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Блок "Информация о вакансии" свёрнут
```typescript
{
  project_id: string,
  block: 'job_info'
}
```

### Кнопка «Следующий этап»

**dash_my_interview_next_stage_clicked**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Клик по кнопке "Следующий этап"
```typescript
{
  project_id: string
}
```

**dash_my_interview_next_stage_modal_opened**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Открыта модалка "Следующий этап"
```typescript
{
  modal: 'next_stage',
  project_id: string
}
```

**dash_my_interview_next_stage_selected**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Выбран пункт в дропдауне этапа
```typescript
{
  project_id: string,
  stage: string
}
```

**dash_my_interview_next_stage_cancel_clicked**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Клик по кнопке "Отмена" в модалке этапа
```typescript
{
  project_id: string
}
```

**dash_my_interview_next_stage_proceed_clicked**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Клик по кнопке "Перейти" в модалке этапа
```typescript
{
  project_id: string
}
```

**dash_my_interview_next_stage_completed**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Перевод на следующий этап успешно завершён
```typescript
{
  project_id: string,
  stage: string,
  result: 'success'
}
```

**dash_my_interview_next_stage_failed**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Ошибка при переводе на следующий этап
```typescript
{
  project_id: string,
  stage: string,
  result: 'error',
  error: string,
  error_type: string
}
```

### Блок «Вопросы интервьюеру» (аккордеон)

**dash_my_interview_question_opened**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Вопрос в аккордеоне развёрнут
```typescript
{
  project_id: string,
  question_id: string
}
```

**dash_my_interview_question_closed**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Вопрос в аккордеоне свёрнут
```typescript
{
  project_id: string,
  question_id: string
}
```

### Блок «Подготовка ответов» (аккордеон)

**dash_my_interview_answer_opened**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Ответ/секция в аккордеоне развёрнута
```typescript
{
  project_id: string,
  answer_id: string
}
```

**dash_my_interview_answer_closed**
File: `src/app/dashboard/interviews/[id]/page.tsx`
Когда: Ответ/секция в аккордеоне свёрнута
```typescript
{
  project_id: string,
  answer_id: string
}
```

---

### Прошлые интервью

**dash_past_interviews_item_clicked**
File: `src/app/dashboard/past-interviews/page.tsx`
Когда: Клик на элемент списка прошлых интервью
```typescript
{
  session_id: string
}
```

**dash_past_interview_detail_viewed**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Детальная страница прошлого интервью открыта
```typescript
{
  session_id: string,
  page_path: string,
  page_title: 'Прошедшее интервью'
}
```

**dash_past_interview_detail_open_failed**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Ошибка при открытии детальной страницы прошлого интервью
```typescript
{
  session_id: string,
  error: string,
  error_type: string
}
```

**dash_past_interview_detail_closed**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Детальная страница прошлого интервью закрыта (переход назад)
```typescript
{
  session_id: string,
  close_reason: 'back_button' | 'navigation'
}
```

**dash_past_interview_stats_section_opened**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Секция "Статистика" открыта
```typescript
{
  session_id: string,
  section: 'stats'
}
```

**dash_past_interview_stats_section_scrolled**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Секция "Статистика" проскроллена
```typescript
{
  session_id: string,
  section: 'stats',
  scroll_percent: number,
  max_scroll_percent: number
}
```

**dash_past_interview_improve_section_opened**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Секция "Над чем поработать" открыта
```typescript
{
  session_id: string,
  section: 'improve'
}
```

**dash_past_interview_improve_section_scrolled**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Секция "Над чем поработать" проскроллена
```typescript
{
  session_id: string,
  section: 'improve',
  scroll_percent: number,
  max_scroll_percent: number
}
```

**dash_past_interview_history_section_opened**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Секция "История ответов" открыта
```typescript
{
  session_id: string,
  section: 'history'
}
```

**dash_past_interview_history_section_scrolled**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Секция "История ответов" проскроллена
```typescript
{
  session_id: string,
  section: 'history',
  scroll_percent: number,
  max_scroll_percent: number
}
```

**dash_past_interview_ai_section_opened**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Секция "AI помощник" открыта
```typescript
{
  session_id: string,
  section: 'ai'
}
```

**dash_past_interview_ai_section_scrolled**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Секция "AI помощник" проскроллена
```typescript
{
  session_id: string,
  section: 'ai',
  scroll_percent: number,
  max_scroll_percent: number
}
```

**dash_past_interview_ai_question_clicked**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Клик на вопрос в диалоге AI помощника
```typescript
{
  session_id: string,
  question_id: string
}
```

**dash_past_interview_ai_dialog_scrolled**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Диалог AI помощника проскроллен
```typescript
{
  session_id: string,
  scroll_percent: number
}
```

**dash_past_interview_link_project_clicked**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Клик на кнопку "Привязать проект"
```typescript
{
  session_id: string
}
```

**dash_past_interview_link_project_modal_opened**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Модальное окно привязки проекта открыто
```typescript
{
  session_id: string,
  modal: 'link_project'
}
```

**dash_past_interview_link_project_modal_closed**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Модальное окно привязки проекта закрыто
```typescript
{
  session_id: string,
  modal: 'link_project',
  close_reason: 'cancel' | 'backdrop' | 'success'
}
```

**dash_past_interview_link_project_project_clicked**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Клик на проект в модальном окне привязки
```typescript
{
  session_id: string,
  project_id: string
}
```

**dash_past_interview_linked_project_clicked**
File: `src/app/dashboard/past-interviews/[id]/page.tsx`
Когда: Клик на уже привязанный проект
```typescript
{
  session_id: string,
  project_id: string,
  to_path: string
}
```

---

### Логаут

**dash_logout_clicked**
File: `src/components/dashboard/navigation/Sidebar.tsx`
Когда: Клик на кнопку "Выход"
```typescript
{
  from_tab: string
}
```

**dash_logout_modal_opened**
File: `src/components/dashboard/navigation/Sidebar.tsx`
Когда: Модальное окно подтверждения выхода открыто
```typescript
{
  from_tab: string,
  modal: 'logout_confirm'
}
```

**dash_logout_cancel_clicked**
File: `src/components/dashboard/navigation/Sidebar.tsx`
Когда: Клик на кнопку "Отмена" в модальном окне выхода
```typescript
{
  from_tab: string,
  modal: 'logout_confirm',
  button_id: 'cancel'
}
```

**dash_logout_confirm_clicked**
File: `src/components/dashboard/navigation/Sidebar.tsx`
Когда: Клик на кнопку "Выйти" в модальном окне выхода
```typescript
{
  from_tab: string,
  modal: 'logout_confirm',
  button_id: 'confirm'
}
```

### Активное интервью (Live Interview)

#### Экран и навигация

**live_intrw_session_viewed**
File: `src/app/interview/page.tsx`
Когда: Открыта страница активного интервью
```typescript
{
  page_path: '/interview',
  page_title: 'Интервью',
  session_id: string
}
```

**live_intrw_back_clicked**
File: `src/app/interview/page.tsx`
Когда: Клик по кнопке "Назад" (возврат в дашборд)
```typescript
{
  from_path: '/interview',
  to_path: '/dashboard',
  session_id: string
}
```

---

#### Запись / шаринг вкладки

**live_intrw_recording_start_clicked**
File: `src/app/interview/page.tsx`
Когда: Клик по кнопке "Начать" запись
```typescript
{
  session_id: string
}
```

**live_intrw_recording_started**
File: `src/app/interview/page.tsx`
Когда: Шаринг/запись успешно начались
```typescript
{
  session_id: string,
  result: 'success'
}
```

**live_intrw_recording_failed**
File: `src/app/interview/page.tsx`
Когда: Не удалось начать шаринг/запись
```typescript
{
  session_id: string,
  result: 'error',
  error: string,
  error_type: string
}
```

**live_intrw_recording_stop_clicked**
File: `src/app/interview/page.tsx`
Когда: Клик по кнопке "Остановить" запись
```typescript
{
  session_id: string
}
```

**live_intrw_recording_stopped**
File: `src/app/interview/page.tsx`
Когда: Запись/шаринг успешно остановлены
```typescript
{
  session_id: string,
  result: 'success'
}
```

---

#### Общие действия страницы

**live_intrw_notes_clicked**
File: `src/app/interview/page.tsx`
Когда: Клик по кнопке "Заметки"
```typescript
{
  session_id: string
}
```

**live_intrw_end_session_clicked**
File: `src/app/interview/page.tsx`
Когда: Клик по кнопке "Завершить сессию"
```typescript
{
  session_id: string
}
```

**live_intrw_layout_sidebar_clicked**
File: `src/app/interview/page.tsx`
Когда: Выбран режим компоновки "Сайдбар"
```typescript
{
  session_id: string
}
```

**live_intrw_layout_split_clicked**
File: `src/app/interview/page.tsx`
Когда: Выбран режим компоновки "Разделить"
```typescript
{
  session_id: string
}
```

---

#### Блок "Видео"

**live_intrw_video_closed**
File: `src/app/interview/page.tsx`
Когда: Клик по крестику закрытия видео
```typescript
{
  session_id: string,
  close_reason: 'close_icon'
}
```

**live_intrw_video_add_clicked**
File: `src/app/interview/page.tsx`
Когда: Клик по кнопке "Добавить видео"
```typescript
{
  session_id: string
}
```

**live_intrw_video_added**
File: `src/app/interview/page.tsx`
Когда: Видео успешно добавлено/открыто
```typescript
{
  session_id: string,
  result: 'success'
}
```

**live_intrw_video_add_failed**
File: `src/app/interview/page.tsx`
Когда: Ошибка при добавлении/открытии видео
```typescript
{
  session_id: string,
  result: 'error',
  error: string,
  error_type: string
}
```

---

#### Скриншоты

**live_intrw_screenshot_full_clicked**
File: `src/app/interview/page.tsx`
Когда: Клик по "Скриншот всей области"
```typescript
{
  session_id: string
}
```

**live_intrw_screenshot_full_completed**
File: `src/app/interview/page.tsx`
Когда: Полный скриншот успешно создан
```typescript
{
  session_id: string,
  result: 'success'
}
```

**live_intrw_screenshot_full_failed**
File: `src/app/interview/page.tsx`
Когда: Ошибка при создании полного скриншота
```typescript
{
  session_id: string,
  result: 'error',
  error: string,
  error_type: string
}
```

**live_intrw_screenshot_area_clicked**
File: `src/app/interview/page.tsx`
Когда: Клик по "Скриншот выделенной области"
```typescript
{
  session_id: string
}
```

**live_intrw_screenshot_area_selection_made**
File: `src/app/interview/page.tsx`
Когда: Область для скриншота выделена
```typescript
{
  session_id: string,
  selection_defined: true
}
```

**live_intrw_screenshot_area_cancel_clicked**
File: `src/app/interview/page.tsx`
Когда: Клик по "Отмена" в режиме выделения области
```typescript
{
  session_id: string
}
```

**live_intrw_screenshot_area_completed**
File: `src/app/interview/page.tsx`
Когда: Скриншот выделенной области успешно создан
```typescript
{
  session_id: string,
  result: 'success'
}
```

**live_intrw_screenshot_area_failed**
File: `src/app/interview/page.tsx`
Когда: Ошибка при создании скриншота области
```typescript
{
  session_id: string,
  result: 'error',
  error: string,
  error_type: string
}
```

---

#### Блок "AI-помощник" - Вкладки

**live_intrw_ai_tab_recent_clicked**
File: `src/app/interview/page.tsx`
Когда: Выбрана вкладка "Последние"
```typescript
{
  session_id: string,
  tab: 'recent'
}
```

**live_intrw_ai_tab_history_clicked**
File: `src/app/interview/page.tsx`
Когда: Выбрана вкладка "История"
```typescript
{
  session_id: string,
  tab: 'history'
}
```

---

#### Блок "AI-помощник" - Сообщения

**live_intrw_ai_message_field_clicked**
File: `src/app/interview/page.tsx`
Когда: Фокус в поле ввода сообщения
```typescript
{
  session_id: string,
  field_name: 'ai_message'
}
```

**live_intrw_ai_add_media_clicked**
File: `src/app/interview/page.tsx`
Когда: Клик по кнопке "Добавить вложения/медиа"
```typescript
{
  session_id: string
}
```

**live_intrw_ai_send_clicked**
File: `src/app/interview/page.tsx`
Когда: Отправка сообщения AI-помощнику
```typescript
{
  session_id: string,
  has_text: boolean,
  has_media: boolean
}
```

**live_intrw_ai_history_item_clicked**
File: `src/app/interview/page.tsx`
Когда: Клик по элементу истории ответов AI
```typescript
{
  session_id: string,
  item_id: string
}
```

---

#### Блок "Транскрипции"

**live_intrw_transcript_clicked**
File: `src/app/interview/page.tsx`
Когда: Клик по одному транскрипту
```typescript
{
  session_id: string,
  transcript_id: string
}
```

**live_intrw_transcripts_multi_selected**
File: `src/app/interview/page.tsx`
Когда: Выделено несколько транскриптов
```typescript
{
  session_id: string,
  count: number
}
```

**live_intrw_transcript_send_to_ai_clicked**
File: `src/app/interview/page.tsx`
Когда: Отправлен один транскрипт в AI
```typescript
{
  session_id: string,
  transcript_id: string
}
```

**live_intrw_transcripts_send_to_ai_clicked**
File: `src/app/interview/page.tsx`
Когда: Отправлено несколько транскриптов в AI
```typescript
{
  session_id: string,
  count: number
}
```

**live_intrw_text_selection_send_to_ai_clicked**
File: `src/app/interview/page.tsx`
Когда: Отправлен произвольный выделенный текст в AI
```typescript
{
  session_id: string,
  has_text: true
}
```
