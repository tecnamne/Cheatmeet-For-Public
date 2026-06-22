/**
 * E2E тесты страницы согласия на обработку персональных данных
 */

import { test, expect } from '@playwright/test';

test.describe('Страница согласия на обработку персональных данных', () => {
  test('загружается корректно', async ({ page }) => {
    await page.goto('/personal-data-consent');

    await expect(page).toHaveTitle(/Согласие на обработку персональных данных|AI Interview Copilot/i);
  });

  test('содержит текст согласия', async ({ page }) => {
    await page.goto('/personal-data-consent');

    const bodyText = await page.textContent('body');
    expect(bodyText).toBeTruthy();
    expect(bodyText!.length).toBeGreaterThan(100);
  });

  test('содержит заголовки', async ({ page }) => {
    await page.goto('/personal-data-consent');

    const headings = page.locator('h1, h2');
    const count = await headings.count();
    expect(count).toBeGreaterThan(0);
  });
});
