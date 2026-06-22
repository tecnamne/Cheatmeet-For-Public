/**
 * E2E тесты страницы восстановления аккаунта
 */

import { test, expect } from '@playwright/test';

test.describe('Страница восстановления аккаунта', () => {
  test('загружается корректно', async ({ page }) => {
    await page.goto('/recover-account');

    await expect(page).toHaveTitle(/Восстановление аккаунта|AI Interview Copilot/i);
  });

  test('содержит форму восстановления', async ({ page }) => {
    await page.goto('/recover-account');

    const form = page.locator('form');
    await expect(form).toBeVisible();
  });

  test('содержит поле email', async ({ page }) => {
    await page.goto('/recover-account');

    const emailInput = page.locator('input[name="email"], input[type="email"]');
    await expect(emailInput).toBeVisible();
  });

  test('содержит кнопку отправки', async ({ page }) => {
    await page.goto('/recover-account');

    const submitButton = page.locator('button[type="submit"]');
    await expect(submitButton).toBeVisible();
  });

  test('содержит ссылку на логин', async ({ page }) => {
    await page.goto('/recover-account');

    const backButton = page.getByRole('button', { name: 'Вернуться к входу' });
    await expect(backButton).toBeVisible();
  });
});
