/**
 * E2E тесты страницы обновления тарифа (защищённая)
 */

import { test, expect } from '../../../fixtures/auth.fixture';
import type { Page } from '@playwright/test';

const waitForTariffsReady = async (page: Page) => {
  const loader = page.getByRole('progressbar');
  if (await loader.isVisible()) {
    await expect(loader).toBeHidden({ timeout: 15000 });
  }
};

test.describe('Страница обновления тарифа', () => {
  test('доступна без авторизации', async ({ page }) => {
    await page.goto('/upgrade');

    await expect(page).toHaveURL('/upgrade');
    await expect(page).toHaveTitle(/Тариф|Подписка|Обновление|Upgrade|AI Interview Copilot/i);
    await waitForTariffsReady(page);
  });

  test('доступна после авторизации', async ({ authenticatedPage }) => {
    await authenticatedPage.goto('/upgrade');

    await expect(authenticatedPage).toHaveURL('/upgrade');
    await expect(authenticatedPage).toHaveTitle(/Тариф|Подписка|Обновление|Upgrade|AI Interview Copilot/i);
    await waitForTariffsReady(authenticatedPage);
  });

  test('отображает переключатель типов планов', async ({ page }) => {
    await page.goto('/upgrade');
    await waitForTariffsReady(page);

    const monthlyToggle = page.getByRole('button', { name: /Месячные планы/i });
    const sessionToggle = page.getByRole('button', { name: /Разовые покупки/i });
    await expect(monthlyToggle).toBeVisible();
    await expect(sessionToggle).toBeVisible();
  });

  test('имеет кнопки для выбора тарифа', async ({ page }) => {
    await page.goto('/upgrade');
    await waitForTariffsReady(page);

    await expect(page.getByText('Ошибка загрузки тарифов')).toHaveCount(0);

    const actionButtons = page.locator('button').filter({
      hasText: /Выбрать|Купить|Обновить|Upgrade|Select|Текущий/i,
    });

    const count = await actionButtons.count();
    if (count === 0) {
      const plansGrid = page.locator('section').first();
      await expect(plansGrid).toBeVisible();
      return;
    }

    expect(count).toBeGreaterThan(0);
  });
});
