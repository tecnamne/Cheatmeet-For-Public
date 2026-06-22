/**
 * Фикстура авторизации для Playwright тестов
 *
 * Предоставляет авторизованную страницу (authenticatedPage) с сохранённой сессией.
 * Авторизация выполняется один раз, состояние сохраняется и переиспользуется.
 * Включает автоматическое логирование консоли браузера и HTTP запросов.
 */

/* eslint-disable react-hooks/rules-of-hooks */

import { test as base, Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const STORAGE_STATE_PATH = path.join(__dirname, '../../.auth/user.json');

// Расширяем базовый тест с кастомной фикстурой
type AuthFixtures = {
  authenticatedPage: Page;
};

interface LogEntry {
  timestamp: string;
  type: 'console' | 'error' | 'request' | 'response' | 'pageError';
  level?: string;
  message: string;
  url?: string;
  status?: number;
  stack?: string;
}

const isLoginPageVisible = async (page: Page): Promise<boolean> => {
  const heading = page.getByRole('heading', { name: /Вход/i });
  const submitButton = page.getByRole('button', { name: /Войти/i });
  const emailInput = page.locator('input[type="email"]');

  const checks = await Promise.all([
    heading.isVisible().catch(() => false),
    submitButton.isVisible().catch(() => false),
    emailInput.isVisible().catch(() => false),
  ]);

  return checks.some(Boolean);
};

const isDashboardPageVisible = async (page: Page): Promise<boolean> => {
  const sidebar = page.locator('.MuiDrawer-paper').first();
  const toggleButton = page.locator(
    'button[title="Развернуть панель"], button[title="Свернуть панель"]',
  );
  const dashboardHeading = page.getByText('Новое интервью');

  const checks = await Promise.all([
    sidebar.isVisible().catch(() => false),
    toggleButton.isVisible().catch(() => false),
    dashboardHeading.isVisible().catch(() => false),
  ]);

  return checks.some(Boolean);
};

const waitForLoginOutcome = async (page: Page) => {
  const dashboardPromise = page
    .waitForURL(/\/dashboard/, { timeout: 15000 })
    .then(() => ({ type: 'dashboard' as const }));

  const dialog = page.getByRole('dialog');
  const dialogPromise = dialog
    .waitFor({ state: 'visible', timeout: 15000 })
    .then(async () => ({
      type: 'dialog' as const,
      dialog,
      text: (await dialog.textContent()) || '',
    }));

  return Promise.race([dashboardPromise, dialogPromise]);
};

/**
 * Настраивает логирование для страницы
 */
function setupLogging(page: Page, testInfo: any) {
  const logs: LogEntry[] = [];
  const testResultDir = testInfo.outputDir;

  // Создаём директорию для логов если не существует
  if (!fs.existsSync(testResultDir)) {
    fs.mkdirSync(testResultDir, { recursive: true });
  }

  const logFilePath = path.join(testResultDir, 'browser.log');
  const summaryPath = path.join(testResultDir, 'test-summary.json');

  // Функция для добавления лога
  const addLog = (entry: LogEntry) => {
    if (!fs.existsSync(testResultDir)) {
      fs.mkdirSync(testResultDir, { recursive: true });
    }
    logs.push(entry);
    const logLine = `[${entry.timestamp}] [${entry.type}] ${entry.level ? `[${entry.level}] ` : ''}${entry.message}${entry.url ? ` | URL: ${entry.url}` : ''}${entry.status ? ` | Status: ${entry.status}` : ''}${entry.stack ? `\nStack: ${entry.stack}` : ''}\n`;
    fs.appendFileSync(logFilePath, logLine);
  };

  // Логируем начало теста
  addLog({
    timestamp: new Date().toISOString(),
    type: 'console',
    level: 'info',
    message: `=== TEST START: ${testInfo.title} ===`,
  });

  // Перехват консольных сообщений браузера
  page.on('console', (msg) => {
    addLog({
      timestamp: new Date().toISOString(),
      type: 'console',
      level: msg.type(),
      message: msg.text(),
    });
  });

  // Перехват ошибок страницы
  page.on('pageerror', (error) => {
    addLog({
      timestamp: new Date().toISOString(),
      type: 'pageError',
      message: error.message,
      stack: error.stack,
    });
  });

  // Перехват HTTP запросов
  page.on('request', (request) => {
    if (request.url().includes('/api/')) {
      addLog({
        timestamp: new Date().toISOString(),
        type: 'request',
        message: `${request.method()} ${request.url()}`,
        url: request.url(),
      });
    }
  });

  // Перехват HTTP ответов
  page.on('response', (response) => {
    if (response.url().includes('/api/')) {
      addLog({
        timestamp: new Date().toISOString(),
        type: 'response',
        message: `${response.status()} ${response.url()}`,
        url: response.url(),
        status: response.status(),
      });
    }
  });

  // Возвращаем функцию для сохранения итогов
  return () => {
    addLog({
      timestamp: new Date().toISOString(),
      type: 'console',
      level: 'info',
      message: `=== TEST END: ${testInfo.title} | Status: ${testInfo.status} ===`,
    });

    // Сохраняем итоговый JSON с логами
    fs.writeFileSync(
      summaryPath,
      JSON.stringify(
        {
          testTitle: testInfo.title,
          testFile: testInfo.file,
          status: testInfo.status,
          duration: testInfo.duration,
          errors: testInfo.errors,
          logs: logs,
        },
        null,
        2
      )
    );
  };
}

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

  const outcome = await waitForLoginOutcome(page);
  if (outcome.type === 'dialog') {
    const dialogText = outcome.text;
    const isQueue =
      /очереди|приглашение/i.test(dialogText) ||
      /Регистрация доступна только по приглашениям/i.test(dialogText) ||
      /Вы в очереди/i.test(dialogText);

    if (isQueue) {
      throw new Error(`Авторизация в очереди: ${dialogText}`);
    }

    throw new Error(`Авторизация не выполнена: ${dialogText}`);
  }

  await page.waitForLoadState('domcontentloaded', { timeout: 10000 });

  console.log('✅ Авторизация выполнена успешно');

  // Сохраняем состояние сессии
  await page.context().storageState({ path: STORAGE_STATE_PATH });
}

/**
 * Загружает сохранённое состояние авторизации или выполняет новую авторизацию.
 * Автоматически обновляет устаревшие токены через механизм refresh или реавторизацию.
 */
export const test = base.extend<AuthFixtures>({
  authenticatedPage: async ({ browser }, use, testInfo) => {
    // Проверяем существует ли сохранённое состояние
    const storageStateExists = fs.existsSync(STORAGE_STATE_PATH);

    let context;
    if (storageStateExists) {
      // Используем сохранённое состояние
      context = await browser.newContext({
        storageState: STORAGE_STATE_PATH,
      });
      
      // Проверяем валидность токенов через редирект
      const checkPage = await context.newPage();
      try {
        await checkPage.goto('/dashboard', { waitUntil: 'domcontentloaded', timeout: 15000 });
        
        // Даём время на обработку API ответов и возможный редирект
        await checkPage.waitForTimeout(1000);

        // Если редиректнуло на логин - токены мёртвые, обновление не помогло
        const isTokenExpired =
          checkPage.url().includes('/login') ||
          (await isLoginPageVisible(checkPage)) ||
          !(await isDashboardPageVisible(checkPage));
        await checkPage.close();

        if (isTokenExpired) {
          console.log('⚠️ Токены устарели, выполняю реавторизацию...');
          await context.close();

          // Удаляем устаревшее состояние
          if (fs.existsSync(STORAGE_STATE_PATH)) {
            fs.unlinkSync(STORAGE_STATE_PATH);
          }

          // Создаём новый контекст и авторизуемся
          context = await browser.newContext();
          const authPage = await context.newPage();
          await authenticate(authPage);
          await authPage.close();

          // Пересоздаём контекст с новым состоянием
          await context.close();
          context = await browser.newContext({
            storageState: STORAGE_STATE_PATH,
          });
        }
      } catch (error) {
        // Если произошла ошибка при проверке - считаем что токены битые
        console.log('⚠️ Ошибка проверки токенов, выполняю реавторизацию...', error);
        await checkPage.close();
        await context.close();

        // Удаляем устаревшее состояние
        if (fs.existsSync(STORAGE_STATE_PATH)) {
          fs.unlinkSync(STORAGE_STATE_PATH);
        }

        // Создаём новый контекст и авторизуемся
        context = await browser.newContext();
        const authPage = await context.newPage();
        await authenticate(authPage);
        await authPage.close();

        // Пересоздаём контекст с новым состоянием
        await context.close();
        context = await browser.newContext({
          storageState: STORAGE_STATE_PATH,
        });
      }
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

    // Настраиваем логирование
    const finalizeLogs = setupLogging(page, testInfo);

    // Предоставляем авторизованную страницу тесту
    await use(page);

    // Сохраняем итоговые логи
    finalizeLogs();

    // Очистка
    await page.close();
    await context.close();
  },
});

export { expect } from '@playwright/test';
