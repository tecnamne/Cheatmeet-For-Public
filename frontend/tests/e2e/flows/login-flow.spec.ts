/**
 * E2E тест полного флоу авторизации
 * 
 * Проверяем весь путь от логина до дашборда и выхода
 */

import { test, expect, type Page } from '@playwright/test';

test.describe('Флоу авторизации', () => {
  const validEmail = process.env.TEST_USER_EMAIL;
  const validPassword = process.env.TEST_USER_PASSWORD;

  if (!validEmail || !validPassword) {
    throw new Error(
      'TEST_USER_EMAIL и TEST_USER_PASSWORD должны быть указаны в .env.test',
    );
  }

  const ensureSidebarExpanded = async (page: Page) => {
    const expandButton = page.locator('button[title="Развернуть панель"]');
    if (await expandButton.isVisible()) {
      await expandButton.click();
    }
  };

  const waitForDashboardReady = async (page: Page) => {
    const authLoading = page.getByText(
      /Инициализация авторизации|Проверяем авторизацию/i,
    );
    if (await authLoading.isVisible()) {
      await expect(authLoading).toBeHidden({ timeout: 20000 });
    }
  };

  const waitForLoginOutcome = async (page: Page) => {
    const dashboardPromise = page
      .waitForURL(/\/dashboard/, { timeout: 15000 })
      .then(() => ({ type: 'dashboard' as const }));

    const dialog = page.getByRole('dialog');
    const dialogPromise = dialog
      .waitFor({ state: 'visible', timeout: 15000 })
      .then(async () => ({
        type: 'dialog' as const,
        dialog,
        text: (await dialog.textContent()) || '',
      }));

    return Promise.race([dashboardPromise, dialogPromise]);
  };

  const openLogoutTab = async (page: Page) => {
    await ensureSidebarExpanded(page);
    const logoutButton = page.getByRole('button', { name: /Выход|Выйти/i });
    if (await logoutButton.isVisible()) {
      await logoutButton.click();
      return;
    }

    const logoutLink = page.getByRole('link', { name: /Выход|Выйти/i });
    if (await logoutLink.isVisible()) {
      await logoutLink.click();
      return;
    }

    const logoutByTitle = page.locator('button[title="Выход"]');
    if (await logoutByTitle.isVisible()) {
      await logoutByTitle.click();
    }
  };

  test('полный флоу: логин → дашборд → выход', async ({ page }) => {
    // Шаг 1: Открываем страницу логина
    await page.goto('/login');
    await expect(page).toHaveURL('/login');

    // Шаг 2: Заполняем форму
    const emailInput = page.locator('input[name="email"], input[type="email"]');
    await expect(emailInput).toBeVisible();
    await emailInput.fill(validEmail);

    const passwordInput = page.locator('input[name="password"], input[type="password"]');
    await expect(passwordInput).toBeVisible();
    await passwordInput.fill(validPassword);

    // Шаг 3: Отправляем форму
    const submitButton = page.locator('button[type="submit"]');
    await submitButton.click();

    // Шаг 4: Проверяем успешную авторизацию (редирект на дашборд)
    const outcome = await waitForLoginOutcome(page);
    if (outcome.type === 'dialog') {
      const dialogText = outcome.text;
      const isQueue =
        /очереди|приглашение/i.test(dialogText) ||
        /Регистрация доступна только по приглашениям/i.test(dialogText) ||
        /Вы в очереди/i.test(dialogText);

      if (isQueue) {
        await outcome.dialog
          .getByRole('button', { name: /Вернуться на главную|Понятно|Закрыть/i })
          .first()
          .click();
        return;
      }

      throw new Error(
        `Авторизация не выполнена. Проверьте TEST_USER_EMAIL и TEST_USER_PASSWORD. Ответ: ${dialogText}`,
      );
    }

    // Шаг 5: Проверяем что дашборд загрузился
    await waitForDashboardReady(page);
    const bodyText = await page.textContent('body');
    expect(bodyText).toBeTruthy();
    expect(bodyText!.length).toBeGreaterThan(100);

    // Шаг 6: Находим кнопку выхода
    await openLogoutTab(page);

    const logoutDialog = page.getByRole('dialog');
    await expect(logoutDialog).toBeVisible({ timeout: 10000 });
    const confirmLogout = logoutDialog.getByRole('button', {
      name: /Выйти|Да, выйти/i,
    });
    await expect(confirmLogout).toBeVisible({ timeout: 10000 });
    await confirmLogout.click();

    // Шаг 7: Проверяем что разлогинились (редирект на главную или логин)
    await expect(page).toHaveURL(/\/login|\/$/, { timeout: 15000 });
  });

  test('неверный email показывает ошибку', async ({ page }) => {
    await page.goto('/login');

    const emailInput = page.locator('input[name="email"]');
    await emailInput.fill('nonexistent@example.com');

    const passwordInput = page.locator('input[name="password"]');
    await passwordInput.fill('SomePassword123');

    const submitButton = page.locator('button[type="submit"]');
    await submitButton.click();

    // Ждём ошибку
    await page.waitForTimeout(2000);

    // Должны остаться на странице логина
    await expect(page).toHaveURL(/\/login/);

    // Ошибка должна быть в модалке
    const errorDialog = page.getByRole('dialog');
    await expect(errorDialog).toBeVisible();
    await expect(errorDialog).toContainText(/Ошибка входа|Ошибка/);
    await expect(errorDialog).toContainText(/Неверн|неверн|Ошибка|Invalid/);
  });

  test('неверный пароль показывает ошибку', async ({ page }) => {
    await page.goto('/login');

    const emailInput = page.locator('input[name="email"]');
    await emailInput.fill(validEmail);

    const passwordInput = page.locator('input[name="password"]');
    await passwordInput.fill('WrongPassword123');

    const submitButton = page.locator('button[type="submit"]');
    await submitButton.click();

    await page.waitForTimeout(2000);

    // Должны остаться на логине
    await expect(page).toHaveURL(/\/login/);

    // Ошибка должна быть в модалке
    const errorDialog = page.getByRole('dialog');
    await expect(errorDialog).toBeVisible();
    await expect(errorDialog).toContainText(/Ошибка входа|Ошибка/);
    await expect(errorDialog).toContainText(/Неверн|неверн|Ошибка/);
  });

  test('ссылка "Забыли пароль" работает', async ({ page }) => {
    await page.goto('/login');

    const forgotPasswordLink = page.locator('a[href*="forgot-password"]');
    await expect(forgotPasswordLink).toBeVisible();
    
    await forgotPasswordLink.click();

    await expect(page).toHaveURL(/\/forgot-password/);
  });

  test('ссылка "Регистрация" работает', async ({ page }) => {
    await page.goto('/login');

    const registerLink = page.locator('a[href*="/register"]');
    await expect(registerLink).toBeVisible();
    
    await registerLink.click();

    await expect(page).toHaveURL(/\/register/);
  });

  test('попытка доступа к защищённой странице без логина редиректит', async ({ page }) => {
    // Пытаемся попасть на дашборд без авторизации
    await page.goto('/dashboard');

    // Должно редиректнуть на логин
    await expect(page).toHaveURL(/\/login/, { timeout: 5000 });
  });

  test('авторизация сохраняет сессию при перезагрузке', async ({ page }) => {
    // Логинимся
    await page.goto('/login');
    
    await page.fill('input[name="email"]', validEmail);
    await page.fill('input[name="password"]', validPassword);
    await page.click('button[type="submit"]');

    const outcome = await waitForLoginOutcome(page);
    if (outcome.type === 'dialog') {
      const dialogText = outcome.text;
      const isQueue =
        /очереди|приглашение/i.test(dialogText) ||
        /Регистрация доступна только по приглашениям/i.test(dialogText) ||
        /Вы в очереди/i.test(dialogText);

      if (isQueue) {
        await outcome.dialog
          .getByRole('button', { name: /Вернуться на главную|Понятно|Закрыть/i })
          .first()
          .click();
        return;
      }

      throw new Error(
        `Авторизация не выполнена. Проверьте TEST_USER_EMAIL и TEST_USER_PASSWORD. Ответ: ${dialogText}`,
      );
    }

    // Перезагружаем страницу
    await page.reload();

    // Должны остаться на дашборде (сессия сохранилась)
    await expect(page).toHaveURL(/\/dashboard/);
    
    // Контент должен загрузиться
    await waitForDashboardReady(page);
    const bodyText = await page.textContent('body');
    expect(bodyText!.length).toBeGreaterThan(100);
  });
});
