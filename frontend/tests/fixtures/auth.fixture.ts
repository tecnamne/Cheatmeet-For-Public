/**
 * Auth Fixture для Playwright тестов
 * 
 * Предоставляет авторизованную страницу (authenticatedPage) с сохранённой сессией.
 * Авторизация выполняется один раз, состояние сохраняется и переиспользуется.
 */

/* eslint-disable react-hooks/rules-of-hooks */

import { test as base, Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const STORAGE_STATE_PATH = path.join(__dirname, '../.auth/user.json');

// Расширяем базовый test с кастомным fixture
type AuthFixtures = {
  authenticatedPage: Page;
};

/**
 * Выполняет авторизацию и сохраняет состояние сессии
 */
async function authenticate(page: Page) {
  const email = process.env.TEST_USER_EMAIL!;
  const password = process.env.TEST_USER_PASSWORD!;

  if (!email || !password) {
    throw new Error(
      'TEST_USER_EMAIL и TEST_USER_PASSWORD должны быть указаны в .env.test'
    );
  }

  console.log('🔐 Выполняю авторизацию для тестов...');

  // Переходим на страницу логина
  await page.goto('/login');

  // Заполняем форму
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);

  // Нажимаем кнопку входа
  await page.click('button[type="submit"]');

  // Ждём редиректа на дашборд
  await page.waitForURL('/dashboard', { timeout: 15000 });

  // Проверяем что мы авторизованы - ждём появления основного контента дашборда
  await page.locator('main').first().waitFor({ state: 'visible', timeout: 15000 });

  console.log('✅ Авторизация выполнена успешно');

  // Сохраняем состояние сессии
  await page.context().storageState({ path: STORAGE_STATE_PATH });
}

/**
 * Загружает сохранённое состояние авторизации или выполняет новую авторизацию
 */
export const test = base.extend<AuthFixtures>({
  authenticatedPage: async ({ browser }, use) => {
    // Проверяем существует ли сохранённое состояние
    const storageStateExists = fs.existsSync(STORAGE_STATE_PATH);

    let context;
    if (storageStateExists) {
      // Используем сохранённое состояние
      context = await browser.newContext({
        storageState: STORAGE_STATE_PATH,
      });
    } else {
      // Создаём новый контекст и выполняем авторизацию
      context = await browser.newContext();
      const page = await context.newPage();
      await authenticate(page);
      await page.close();

      // Пересоздаём контекст с сохранённым состоянием
      await context.close();
      context = await browser.newContext({
        storageState: STORAGE_STATE_PATH,
      });
    }

    const page = await context.newPage();

    // Предоставляем авторизованную страницу тесту
    await use(page);

    // Cleanup
    await page.close();
    await context.close();
  },
});

export { expect } from '@playwright/test';
