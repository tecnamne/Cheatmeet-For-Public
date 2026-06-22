/**
 * E2E тесты главной страницы
 * 
 * Проверяем что главная страница загружается корректно
 * и содержит все ключевые элементы.
 */

import { test, expect } from '@playwright/test';

test.describe('Главная страница', () => {
  test('загружается корректно', async ({ page }) => {
    // Переходим на главную страницу
    await page.goto('/');

    // Проверяем что страница загрузилась (статус 200)
    expect(page.url()).toBe('http://localhost:3000/');

    // Проверяем title
    await expect(page).toHaveTitle(/AI Interview Copilot|Помощь на собеседованиях/i);

    // Проверяем что основной контент виден (любой видимый div или main)
    const mainContent = page.locator('body').first();
    await expect(mainContent).toBeVisible();
    
    // Проверяем что есть какой-то текстовый контент
    const bodyText = await page.textContent('body');
    expect(bodyText).toBeTruthy();
    expect(bodyText!.length).toBeGreaterThan(100);
  });

  test('содержит header', async ({ page }) => {
    await page.goto('/');

    // Проверяем наличие header
    const header = page.locator('header, nav, [data-testid="header"]');
    await expect(header.first()).toBeVisible();
  });

  test('кнопка Live-помощник возвращает к хиро', async ({ page }) => {
    await page.goto('/');

    // Уводим страницу вниз, чтобы проверить возврат к первому экрану
    const liveSection = page.locator('#live');
    await liveSection.scrollIntoViewIfNeeded();
    const scrollBefore = await page.evaluate(() => window.scrollY);

    const liveNavButton = page.getByRole('button', { name: 'Live-помощник' }).first();
    await expect(liveNavButton).toBeVisible();
    await liveNavButton.click();

    await page.waitForFunction(() => {
      const hero = document.getElementById('hero');
      if (!hero) {
        return false;
      }
      const rect = hero.getBoundingClientRect();
      return rect.top >= 0 && rect.top <= 120;
    });

    const scrollAfter = await page.evaluate(() => window.scrollY);
    expect(scrollAfter).toBeLessThan(scrollBefore);
  });

  test('содержит footer', async ({ page }) => {
    await page.goto('/');

    // Проверяем наличие footer
    const footer = page.locator('footer, [data-testid="footer"]');
    await expect(footer.first()).toBeVisible();
  });

  test('блок подготовки содержит макет', async ({ page }) => {
    await page.goto('/');

    const preparationSection = page.locator('#preparation');
    await expect(preparationSection).toBeVisible();

    const preview = preparationSection.getByTestId('preparation-preview');
    await expect(preview).toBeVisible();
    await expect(preparationSection.getByTestId('preparation-preview')).toBeVisible();
  });

  test('кнопка Демо ведёт к видео в хиро', async ({ page }) => {
    await page.goto('/');

    const demoButton = page.getByRole('button', { name: 'Демо' }).first();
    await expect(demoButton).toBeVisible();
    await demoButton.click();

    await page.waitForFunction(() => {
      const demo = document.getElementById('hero-demo');
      if (!demo) {
        return false;
      }
      const rect = demo.getBoundingClientRect();
      return rect.top >= 0 && rect.top <= 120;
    });
  });

  test('видео демо доступно и содержит источники', async ({ page }) => {
    await page.goto('/');

    const video = page.getByTestId('hero-demo-video');
    await expect(video).toBeVisible();
    await expect(video).toHaveAttribute('preload', 'metadata');
    await expect(video).toHaveAttribute('data-hls-ready', 'true');
    await expect(page.locator('#hero-demo-caption')).toHaveCount(0);

    const sources = video.locator('source');
    await expect(sources).toHaveCount(4);

    const poster = await video.getAttribute('poster');
    expect(poster).toContain('/videos/hero-demo/hero-demo-poster.jpg');
  });

  test('вкладка Памятки показывает изображение', async ({ page }) => {
    await page.goto('/');

    const notesTab = page.getByRole('tab', { name: 'Памятки' }).first();
    await expect(notesTab).toBeVisible();
    await notesTab.click();

    const notesImage = page.getByRole('img', { name: 'Скрин: памятки' }).first();
    await expect(notesImage).toBeVisible();
  });

  test('не делает запросов к Amplitude', async ({ page }) => {
    const amplitudeRequests: string[] = [];

    page.on('request', (request) => {
      const url = request.url();
      if (url.includes('amplitude.com')) {
        amplitudeRequests.push(url);
      }
    });

    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1500);

    expect(amplitudeRequests).toHaveLength(0);
  });

  test('не содержит JS ошибок в консоли', async ({ page }) => {
    const consoleErrors: string[] = [];

    // Собираем ошибки консоли
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/');

    // Ждём загрузки DOM без ожидания полного network idle (видео может стримиться)
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Проверяем что нет критичных ошибок
    // Игнорируем ошибки от внешних скриптов (аналитика и т.д.)
    const criticalErrors = consoleErrors.filter(
      (error) =>
        !error.includes('amplitude') &&
        !error.includes('analytics') &&
        !error.includes('gtag')
    );

    expect(criticalErrors).toHaveLength(0);
  });

  test('основные кнопки кликабельны', async ({ page }) => {
    await page.goto('/');

    // Ищем основные CTA кнопки (могут иметь разные тексты)
    const ctaButton = page
      .locator('button, a[href*="/register"], a[href*="/login"]')
      .filter({ hasText: /Начать|Войти|Регистрация/i })
      .first();

    await expect(ctaButton).toBeVisible();
    await expect(ctaButton).toBeEnabled();
  });
});
