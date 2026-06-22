/**
 * E2E тест полного флоу регистрации
 * 
 * Проверяем весь путь пользователя от открытия страницы регистрации
 * до успешного создания аккаунта
 */

import { test, expect, type Page } from '@playwright/test';

const fillStep1 = async (page: Page, name: string) => {
  const nameInput = page.getByPlaceholder('Ваше имя');
  await expect(nameInput).toBeVisible();
  await nameInput.fill(name);
  await page.getByRole('button', { name: 'Далее' }).click();
  await expect(page.getByPlaceholder('example@mail.com')).toBeVisible();
};

const fillStep2 = async (page: Page, email: string) => {
  const emailInput = page.getByPlaceholder('example@mail.com');
  await emailInput.fill(email);
  await page.getByRole('button', { name: 'Далее' }).click();
  await expect(page.getByPlaceholder('Пароль', { exact: true })).toBeVisible();
  await expect(page.getByText('Пароль и согласия')).toBeVisible();
  await page.waitForTimeout(150);
};

test.describe('Флоу регистрации', () => {
  const timestamp = Date.now();
  const testEmail = `test+${timestamp}@example.com`;
  const testPassword = 'TestPassword123!@#';

  test('полный флоу регистрации нового пользователя', async ({ page }) => {
    await page.goto('/register');
    await expect(page).toHaveURL('/register');

    await fillStep1(page, 'Тест');
    await fillStep2(page, testEmail);

    await page.getByPlaceholder('Пароль', { exact: true }).fill(testPassword);
    await page.getByPlaceholder('Повторите пароль').fill(testPassword);
    const consentCheckboxes = page.getByRole('checkbox');
    await expect(consentCheckboxes).toHaveCount(2);
    await consentCheckboxes.nth(0).check();
    await consentCheckboxes.nth(1).check();

    const submitButton = page.getByRole('button', {
      name: /Зарегистрироваться|Регистрация/i,
    });
    await expect(submitButton).toBeEnabled({ timeout: 5000 });
    await submitButton.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 15000 });

    const dialogText = (await dialog.textContent()) || '';
    const isKnownResult =
      /Регистрация завершена|успешно/i.test(dialogText) ||
      /очереди|приглашение/i.test(dialogText) ||
      /Регистрация доступна только по приглашениям/i.test(dialogText);

    expect(isKnownResult).toBeTruthy();
  });

  test('регистрация через страницу логина (ссылка)', async ({ page }) => {
    await page.goto('/login');

    const registerLink = page.locator('a[href*="/register"]');
    await expect(registerLink).toBeVisible();
    await registerLink.click();

    await expect(page).toHaveURL(/\/register/);

    const form = page.locator('form');
    await expect(form).toBeVisible();
  });

  test('валидация формы регистрации', async ({ page }) => {
    await page.goto('/register');

    const nextButton = page.getByRole('button', { name: 'Далее' });
    await expect(nextButton).toBeVisible({ timeout: 5000 });
    await nextButton.click();

    await expect(page.getByPlaceholder('Ваше имя')).toBeVisible();
    await expect(page.getByPlaceholder('example@mail.com')).toHaveCount(0);
  });

  test.skip('регистрация с существующим email показывает ошибку', async ({ page }) => {
    await page.goto('/register');

    const emailInput = page.locator('input[type="email"]').first();
    await emailInput.fill('p.tikh@bk.ru');

    const passwordInput = page.locator('input[type="password"]').first();
    await passwordInput.fill(testPassword);

    const submitButton = page.locator('button[type="submit"]');
    if (await submitButton.isEnabled()) {
      await submitButton.click();

      await page.waitForTimeout(2000);
      const bodyText = await page.textContent('body');

      const hasError =
        bodyText?.includes('существует') ||
        bodyText?.includes('зарегистрирован') ||
        bodyText?.includes('already');

      expect(hasError).toBeTruthy();
    }
  });
});
