/**
 * E2E тесты страницы регистрации
 */

import { test, expect, type Page } from '@playwright/test';

const goToStep2 = async (page: Page) => {
  await page.goto('/register');

  const nameInput = page.getByPlaceholder('Ваше имя');
  await expect(nameInput).toBeVisible();
  await nameInput.fill('Тест');

  await page.getByRole('button', { name: 'Далее' }).click();
  await expect(page.getByPlaceholder('example@mail.com')).toBeVisible();
};

const goToStep3 = async (page: Page) => {
  await goToStep2(page);

  const emailInput = page.getByPlaceholder('example@mail.com');
  await emailInput.fill(`test+${Date.now()}@example.com`);

  await page.getByRole('button', { name: 'Далее' }).click();
  await expect(page.getByPlaceholder('Пароль', { exact: true })).toBeVisible();
  await expect(page.getByText('Пароль и согласия')).toBeVisible();
  await page.waitForTimeout(150);
};

test.describe('Страница регистрации', () => {
  test('загружается корректно', async ({ page }) => {
    await page.goto('/register');

    await expect(page).toHaveTitle(/Регистрация|Создать аккаунт|AI Interview Copilot/i);

    const nameInput = page.getByPlaceholder('Ваше имя');
    await expect(nameInput).toBeVisible();
  });

  test('переходит на шаг email после заполнения имени', async ({ page }) => {
    await goToStep2(page);

    const emailInput = page.getByPlaceholder('example@mail.com');
    await expect(emailInput).toBeVisible();
    await expect(emailInput).toBeEditable();
  });

  test('показывает шаг пароля и согласий', async ({ page }) => {
    await goToStep3(page);

    const passwordInput = page.getByPlaceholder('Пароль', { exact: true });
    const confirmInput = page.getByPlaceholder('Повторите пароль');
    await expect(passwordInput).toBeVisible();
    await expect(confirmInput).toBeVisible();

    const consentCheckboxes = page.getByRole('checkbox');
    await expect(consentCheckboxes).toHaveCount(2);

    const submitButton = page.getByRole('button', {
      name: /Зарегистрироваться|Регистрация/i,
    });
    await expect(submitButton).toBeVisible();
  });

  test('содержит ссылку на логин', async ({ page }) => {
    await page.goto('/register');

    const loginLink = page.locator('a[href*="/login"]');
    await expect(loginLink).toBeVisible();
  });

  test('отображает условия использования', async ({ page }) => {
    await goToStep3(page);

    const termsLink = page.locator('a[href="/terms"]');
    const consentLink = page.locator('a[href="/consent"]');
    const personalDataConsentLink = page.locator(
      'a[href="/personal-data-consent"]'
    );
    await expect(termsLink).toBeVisible();
    await expect(consentLink).toBeVisible();
    await expect(personalDataConsentLink).toBeVisible();
  });
});
