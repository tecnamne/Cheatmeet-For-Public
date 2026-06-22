import { defineConfig, devices } from '@playwright/test';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Загружаем переменные окружения для тестов
dotenv.config({ path: path.resolve(__dirname, '.env.test') });

export default defineConfig({
  testDir: './tests/e2e',
  
  // Полностью параллельное выполнение тестов
  fullyParallel: true,
  
  // Запрещаем test.only в CI
  forbidOnly: !!process.env.CI,
  
  // Повторные попытки при падении (только в CI)
  retries: process.env.CI ? 2 : 0,
  
  // Количество воркеров для параллельного запуска
  workers: process.env.CI ? 1 : undefined,
  
  // HTML отчёт по умолчанию
  reporter: [
    ['html', { outputFolder: 'playwright-report' }],
    ['list'], // Консольный вывод
  ],
  
  use: {
    // Базовый URL для тестов
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    
    // Трейсы только при повторных попытках
    trace: 'on-first-retry',
    
    // Скриншоты только при падении
    screenshot: 'only-on-failure',
    
    // Видео только при падении
    video: 'retain-on-failure',
    
    // Таймаут для каждого действия (30 секунд)
    actionTimeout: 30000,
    
    // Таймаут для навигации (60 секунд)
    navigationTimeout: 60000,
  },

  // Таймаут для одного теста (2 минуты)
  timeout: 120000,

  // Таймаут для expect (10 секунд)
  expect: {
    timeout: 10000,
  },

  // Проекты (браузеры)
  projects: [
    {
      name: 'chromium',
      testIgnore: /flows\/(login-flow|dashboard-password-flow)\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'chromium-login-flow',
      testMatch: /flows\/login-flow\.spec\.ts/,
      dependencies: ['chromium'],
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'chromium-password-flow',
      testMatch: /flows\/dashboard-password-flow\.spec\.ts/,
      dependencies: ['chromium-login-flow'],
      use: { ...devices['Desktop Chrome'] },
    },
    // Можно добавить Firefox и Safari позже
    // {
    //   name: 'firefox',
    //   use: { ...devices['Desktop Firefox'] },
    // },
    // {
    //   name: 'webkit',
    //   use: { ...devices['Desktop Safari'] },
    // },
  ],

  // Автозапуск dev сервера перед тестами (только локально)
  webServer: process.env.CI ? undefined : {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 120000,
  },
});
