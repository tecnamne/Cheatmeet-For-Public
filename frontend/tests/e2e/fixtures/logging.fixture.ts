/**
 * Logging fixture для E2E тестов
 * Перехватывает консольные сообщения браузера и сохраняет в файлы
 */

import { test as base, Page, TestInfo } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

interface LogEntry {
  timestamp: string;
  type: 'console' | 'error' | 'request' | 'response' | 'pageError';
  level?: string;
  message: string;
  url?: string;
  status?: number;
  stack?: string;
}

export const test = base.extend<{ loggingPage: Page }>({
  loggingPage: async (
    { page }: { page: Page },
    use: (page: Page) => Promise<void>,
    testInfo: TestInfo
  ) => {
    const logs: LogEntry[] = [];
    const testResultDir = testInfo.outputDir;

    // Создаём директорию для логов если не существует
    if (!fs.existsSync(testResultDir)) {
      fs.mkdirSync(testResultDir, { recursive: true });
    }

    const logFilePath = path.join(testResultDir, 'test.log');

    // Функция для добавления лога
    const addLog = (entry: LogEntry) => {
      logs.push(entry);
      const logLine = `[${entry.timestamp}] [${entry.type}] ${entry.level ? `[${entry.level}] ` : ''}${entry.message}${entry.url ? ` | URL: ${entry.url}` : ''}${entry.status ? ` | Status: ${entry.status}` : ''}${entry.stack ? `\nStack: ${entry.stack}` : ''}\n`;
      fs.appendFileSync(logFilePath, logLine);
    };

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

    // Логируем начало теста
    addLog({
      timestamp: new Date().toISOString(),
      type: 'console',
      level: 'info',
      message: `=== TEST START: ${testInfo.title} ===`,
    });

    // Используем page с логированием
    await use(page);

    // Логируем конец теста
    addLog({
      timestamp: new Date().toISOString(),
      type: 'console',
      level: 'info',
      message: `=== TEST END: ${testInfo.title} | Status: ${testInfo.status} ===`,
    });

    // Сохраняем итоговый JSON с логами
    const summaryPath = path.join(testResultDir, 'test-summary.json');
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
  },
});

export { expect } from '@playwright/test';
