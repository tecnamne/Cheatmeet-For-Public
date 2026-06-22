/**
 * E2E тесты страницы восстановления пароля
 */

import { test, expect } from '@playwright/test';

test.describe('Страница восстановления пароля', () => {
  test('загружается корректно', async ({ page }) => {
    await page.goto('/forgot-password');

    await expect(page).toHaveTitle(/Восстановление|Забыли пароль|AI Interview Copilot/i);
    
    // Проверяем наличие формы
    const form = page.locator('form');
    await expect(form).toBeVisible();
  });

  test('содержит поле email', async ({ page }) => {
    await page.goto('/forgot-password');

    const emailInput = page.locator('input[name="email"], input[type="email"]');
    await expect(emailInput).toBeVisible();
    await expect(emailInput).toBeEditable();
  });

  test('содержит кнопку отправки', async ({ page }) => {
    await page.goto('/forgot-password');

    const submitButton = page.locator('button[type="submit"]');
    await expect(submitButton).toBeVisible();
    await expect(submitButton).toBeEnabled();
  });

  test('содержит ссылку на логин', async ({ page }) => {
    await page.goto('/forgot-password');

    const loginLink = page.locator('a[href*="/login"]');
    await expect(loginLink).toBeVisible();
  });
});
