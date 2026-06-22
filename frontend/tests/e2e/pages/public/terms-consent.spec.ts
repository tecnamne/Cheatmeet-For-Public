/**
 * E2E тесты юридических страниц
 */

import { test, expect } from '@playwright/test';

test.describe('Юридические страницы', () => {
  test('страница пользовательского соглашения отображается', async ({ page }) => {
    await page.goto('/terms');

    await expect(page).toHaveURL(/\/terms/);
    await expect(
      page.getByRole('heading', { name: /Пользовательское соглашение/i }).first()
    ).toBeVisible();
    await expect(page.locator('main').first()).toBeVisible();
  });

  test('навигация из документов ведёт на главную', async ({ page }) => {
    await page.goto('/terms');

    const liveNavButton = page.getByRole('button', { name: 'Live-помощник' }).first();
    await expect(liveNavButton).toBeVisible();
    await liveNavButton.click();

    await expect(page).toHaveURL(/\/#hero/);
    await expect(
      page.getByRole('heading', { name: /AI для собеседований/i }).first()
    ).toBeVisible();
  });

  test('страница политики обработки персональных данных отображается', async ({
    page,
  }) => {
    await page.goto('/consent');

    await expect(page).toHaveURL(/\/consent/);
    await expect(
      page
        .getByRole('heading', {
          name: /Политика обработки персональных данных/i,
        })
        .first()
    ).toBeVisible();
    await expect(page.locator('main').first()).toBeVisible();
  });

  test('страница согласия на обработку персональных данных отображается', async ({
    page,
  }) => {
    await page.goto('/personal-data-consent');

    await expect(page).toHaveURL(/\/personal-data-consent/);
    await expect(
      page
        .getByRole('heading', {
          name: /Согласие на обработку персональных данных/i,
        })
        .first()
    ).toBeVisible();
    await expect(page.locator('main').first()).toBeVisible();
  });
});
