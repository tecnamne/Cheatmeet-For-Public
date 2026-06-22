/**
 * E2E тесты страницы интервью (защищённая)
 */

import { test, expect } from '../../../fixtures/auth.fixture';

test.describe('Страница интервью', () => {
  test('для авторизованного без сессии редиректит на /dashboard', async ({ authenticatedPage }) => {
    await authenticatedPage.goto('/dashboard');
    await authenticatedPage.evaluate(() => {
      localStorage.removeItem('interviewSession');
    });

    await authenticatedPage.goto('/interview');
    await authenticatedPage.waitForURL(/\/dashboard/, { timeout: 15000 });
  });

  test('без авторизации уходит на /login или /dashboard', async ({ page }) => {
    await page.goto('/interview');

    await page.waitForURL(/\/login|\/dashboard/, { timeout: 15000 });
    expect(page.url()).not.toContain('/interview');
  });

  test('страница не имеет вертикального скролла', async ({
    authenticatedPage,
  }) => {
    await authenticatedPage.addInitScript((session) => {
      localStorage.setItem('interviewSession', JSON.stringify(session));
    }, {
      session_id: 'test-session',
      position: 'Тестовое интервью',
    });

    await authenticatedPage.goto('/interview');
    await authenticatedPage
      .getByText('Собеседование', { exact: true })
      .waitFor();

    const { scrollHeight, viewportHeight } =
      await authenticatedPage.evaluate(() => {
        const root = document.documentElement;
        const body = document.body;
        const height = Math.max(
          root.scrollHeight,
          body.scrollHeight,
          root.offsetHeight,
          body.offsetHeight,
        );
        return { scrollHeight: height, viewportHeight: window.innerHeight };
      });

    expect(scrollHeight).toBeLessThanOrEqual(viewportHeight + 1);
  });

  test('не показывает предупреждение о вакансии', async ({
    authenticatedPage,
  }) => {
    const warningMessage =
      'Уважаемый пользователь, вы не указали ссылку на вакансию при инициализации интервью, рекомендуем вам в дальнейшем указывать ссылку на вакансию, это может повысить ориентированность вашего персонального помощника.';

    await authenticatedPage.addInitScript(
      ({ session, warning }) => {
        localStorage.setItem('interviewSession', JSON.stringify(session));
        localStorage.setItem('vacancyWarning', JSON.stringify(warning));
      },
      {
        session: {
          session_id: 'test-session',
          position: 'Тестовое интервью',
        },
        warning: {
          message: warningMessage,
          timestamp: Date.now(),
          type: 'warning',
        },
      },
    );

    await authenticatedPage.goto('/interview');
    await authenticatedPage
      .getByText('Собеседование', { exact: true })
      .waitFor();

    await expect(
      authenticatedPage.getByText(warningMessage, { exact: true }),
    ).toHaveCount(0);
  });

  test('в заметках нет счётчика количества', async ({
    authenticatedPage,
  }) => {
    await authenticatedPage.addInitScript((session) => {
      localStorage.setItem('interviewSession', JSON.stringify(session));
    }, {
      session_id: 'test-session',
      position: 'Тестовое интервью',
    });

    await authenticatedPage.goto('/interview');
    await authenticatedPage
      .getByText('Собеседование', { exact: true })
      .waitFor();

    const notesButton = authenticatedPage.locator('button', {
      has: authenticatedPage.locator('svg[data-testid="NoteOutlinedIcon"]'),
    });

    await notesButton.click();

    const popover = authenticatedPage.getByRole('dialog', { name: 'Заметки' });
    await popover.waitFor();

    await expect(popover.getByText(/шт\\./)).toHaveCount(0);
  });
});
