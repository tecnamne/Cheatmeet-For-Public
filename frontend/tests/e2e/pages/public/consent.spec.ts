/**
 * E2E тесты страницы политики обработки персональных данных
 */

import { test, expect } from '@playwright/test';

test.describe('Страница политики', () => {
  test('загружается корректно', async ({ page }) => {
    await page.goto('/consent');

    await expect(page).toHaveTitle(/Политика|Обработка персональных данных|AI Interview Copilot/i);
  });

  test('содержит текст политики', async ({ page }) => {
    await page.goto('/consent');

    const bodyText = await page.textContent('body');
    expect(bodyText).toBeTruthy();
    expect(bodyText!.length).toBeGreaterThan(100);
  });

  test('содержит заголовки', async ({ page }) => {
    await page.goto('/consent');

    const headings = page.locator('h1, h2');
    const count = await headings.count();
    expect(count).toBeGreaterThan(0);
  });
});
