/**
 * E2E тест страницы тарифов (цены)
 * 
 * Проверяем отображение и работу страницы с тарифами
 */

import { test, expect } from '@playwright/test';

test.describe('Страница тарифов (цены)', () => {
  test('страница /upgrade загружается', async ({ page }) => {
    await page.goto('/upgrade');

    await expect(page).toHaveTitle(/Тариф|Подписка|Цены|Upgrade|AI Interview Copilot/i);
    
    // Контент загрузился
    const bodyText = await page.textContent('body');
    expect(bodyText).toBeTruthy();
    expect(bodyText!.length).toBeGreaterThan(100);
  });

  test('отображаются карточки тарифов', async ({ page }) => {
    await page.goto('/upgrade');

    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const bodyText = await page.textContent('body');
    
    // Проверяем что есть упоминания тарифов
    const hasPricingContent = 
      bodyText?.includes('тариф') ||
      bodyText?.includes('минут') ||
      bodyText?.includes('₽') ||
      bodyText?.includes('руб');
    
    expect(hasPricingContent).toBeTruthy();
  });

  test('тарифы загружаются через API', async ({ page }) => {
    let apiCalled = false;
    let apiResponse: { monthly_plans?: unknown[]; one_time_packages?: unknown[] } | null = null;

    // Перехватываем API запрос
    page.on('response', async (response) => {
      if (response.url().includes('/api/backend/tariffs')) {
        apiCalled = true;
        if (response.status() === 200) {
          apiResponse = await response.json();
        }
      }
    });

    await page.goto('/upgrade');
    await page.waitForLoadState('networkidle');

    // API должен был быть вызван
    expect(apiCalled).toBeTruthy();
    
    // Ответ должен содержать тарифы
    if (apiResponse) {
      const monthlyPlans = Array.isArray(apiResponse.monthly_plans)
        ? apiResponse.monthly_plans
        : [];
      const oneTimePackages = Array.isArray(apiResponse.one_time_packages)
        ? apiResponse.one_time_packages
        : [];
      const totalCount = monthlyPlans.length + oneTimePackages.length;

      expect(totalCount).toBeGreaterThan(0);
    }
  });

  test('тарифы имеют кнопки действия', async ({ page }) => {
    await page.goto('/upgrade');
    await page.waitForLoadState('networkidle');

    // Ищем кнопки выбора/покупки тарифа
    const actionButtons = page.locator('button').filter({
      hasText: /Выбрать|Купить|Текущий|Current|Select/i,
    });

    const count = await actionButtons.count();
    
    // Должны быть кнопки действий
    expect(count).toBeGreaterThan(0);
  });

  test('есть переключатель типов планов', async ({ page }) => {
    await page.goto('/upgrade');
    await page.waitForLoadState('networkidle');

    const monthlyToggle = page.getByRole('button', { name: /Месячные планы/i });
    const sessionToggle = page.getByRole('button', { name: /Разовые покупки/i });

    await expect(monthlyToggle).toBeVisible();
    await expect(sessionToggle).toBeVisible();

    await monthlyToggle.click();
    await sessionToggle.click();
  });

  test('клик на тариф открывает модальное окно', async ({ page }) => {
    await page.goto('/upgrade');
    await page.waitForLoadState('networkidle');

    const selectButton = page.locator('button').filter({
      hasText: /Выбрать|Купить|Select/i,
    }).first();

    await expect(selectButton).toBeVisible();
    await selectButton.click();

    const modalText = page.getByText(/Переход на план|будет реализован/i).first();
    await expect(modalText).toBeVisible({ timeout: 5000 });
  });
});
