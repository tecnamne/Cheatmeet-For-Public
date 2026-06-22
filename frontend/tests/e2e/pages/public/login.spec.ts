/**
 * E2E тесты страницы логина
 */

import { test, expect } from '@playwright/test';

test.describe('Страница логина', () => {
  test('загружается корректно', async ({ page }) => {
    await page.goto('/login');

    await expect(page).toHaveTitle(/Вход|Логин|AI Interview Copilot/i);
    
    // Проверяем наличие формы логина
    const emailInput = page.locator('input[name="email"], input[type="email"]');
    await expect(emailInput).toBeVisible();

    const passwordInput = page.locator('input[name="password"], input[type="password"]');
    await expect(passwordInput).toBeVisible();

    const submitButton = page.locator('button[type="submit"]');
    await expect(submitButton).toBeVisible();
  });

  test('форма содержит все необходимые поля', async ({ page }) => {
    await page.goto('/login');

    // Email поле
    const emailInput = page.locator('input[name="email"], input[type="email"]');
    await expect(emailInput).toBeEditable();

    // Пароль поле
    const passwordInput = page.locator('input[name="password"], input[type="password"]');
    await expect(passwordInput).toBeEditable();

    // Кнопка отправки
    const submitButton = page.locator('button[type="submit"]');
    await emailInput.fill('test@example.com');
    await passwordInput.fill('ValidPass123!');
    await expect(submitButton).toBeEnabled();
  });

  test('содержит ссылку на регистрацию', async ({ page }) => {
    await page.goto('/login');

    // Ищем ссылку на регистрацию
    const registerLink = page.locator('a[href*="/register"]');
    await expect(registerLink).toBeVisible();
  });

  test('содержит ссылку на восстановление пароля', async ({ page }) => {
    await page.goto('/login');

    // Ищем ссылку на восстановление
    const forgotPasswordLink = page.locator('a[href*="forgot-password"]');
    await expect(forgotPasswordLink).toBeVisible();
  });

  test('показывает ошибку при пустых полях', async ({ page }) => {
    await page.goto('/login');

    // Проверяем что кнопка недоступна без заполнения
    const submitButton = page.locator('button[type="submit"]');
    await expect(submitButton).toBeDisabled();
  });
});
