/**
 * E2E тесты страницы условий использования
 */

import { test, expect } from '@playwright/test';

test.describe('Страница условий использования', () => {
  test('загружается корректно', async ({ page }) => {
    await page.goto('/terms');

    await expect(page).toHaveTitle(/Условия|Пользовательское соглашение|AI Interview Copilot/i);
  });

  test('содержит текст условий', async ({ page }) => {
    await page.goto('/terms');

    const bodyText = await page.textContent('body');
    expect(bodyText).toBeTruthy();
    expect(bodyText!.length).toBeGreaterThan(100);
  });

  test('содержит основные разделы', async ({ page }) => {
    await page.goto('/terms');

    // Проверяем что есть заголовки или структурированный текст
    const headings = page.locator('h1, h2, h3');
    const count = await headings.count();
    expect(count).toBeGreaterThan(0);
  });
});
