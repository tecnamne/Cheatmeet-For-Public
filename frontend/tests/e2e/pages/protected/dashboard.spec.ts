/**
 * E2E тесты защищённых страниц дашборда
 */

import { test, expect } from '../../../fixtures/auth.fixture';

test.describe('Дашборд (защищённая страница)', () => {
  test('доступен после авторизации', async ({ authenticatedPage }) => {
    await authenticatedPage.goto('/dashboard');

    await authenticatedPage.waitForSelector('.MuiDrawer-paper', {
      timeout: 15000,
    });
    await expect(authenticatedPage).toHaveURL('/dashboard');
    await expect(authenticatedPage).toHaveTitle(/Дашборд|Dashboard|AI Interview Copilot/i);
  });

  test('содержит сайдбар с навигацией', async ({ authenticatedPage }) => {
    await authenticatedPage.goto('/dashboard');

    const expandButton = authenticatedPage.locator(
      'button[title="Развернуть панель"]'
    );
    if (await expandButton.isVisible()) {
      await expandButton.click();
    }

    // Проверяем наличие сайдбара
    const sidebar = authenticatedPage.locator('.MuiDrawer-paper').first();
    await expect(sidebar).toBeVisible();
  });

  test('содержит основной контент', async ({ authenticatedPage }) => {
    await authenticatedPage.goto('/dashboard');

    // Проверяем что есть контентная область
    const mainContent = authenticatedPage.locator('main, [role="main"]').first();
    await expect(mainContent).toBeVisible();
  });

  test('редиректит на /login без авторизации', async ({ page }) => {
    await page.goto('/dashboard');

    // Должен редиректить на страницу логина
    await expect(page).toHaveURL(/\/login/);
  });

  test('отображает профиль пользователя', async ({ authenticatedPage }) => {
    await authenticatedPage.goto('/dashboard');

    const expandButton = authenticatedPage.locator(
      'button[title="Развернуть панель"]'
    );
    if (await expandButton.isVisible()) {
      await expandButton.click();
    }

    const sidebar = authenticatedPage.locator('.MuiDrawer-paper').first();
    await expect(sidebar.getByText('План')).toBeVisible({ timeout: 10000 });
    await expect(sidebar.getByText('Минуты')).toBeVisible({ timeout: 10000 });
  });

  test('навигация по табам работает', async ({ authenticatedPage }) => {
    await authenticatedPage.goto('/dashboard');

    const expandButton = authenticatedPage.locator(
      'button[title="Развернуть панель"]'
    );
    if (await expandButton.isVisible()) {
      await expandButton.click();
    }

    const myInterviewsTab = authenticatedPage.getByRole('button', {
      name: 'Мои собеседования',
    });
    await myInterviewsTab.click();
    await expect(authenticatedPage).toHaveURL(/tab=my-interviews/);

    const profileTab = authenticatedPage.getByRole('button', {
      name: /Резюме( и профиль)?/i,
    });
    await profileTab.click();
    await expect(authenticatedPage).toHaveURL(/tab=profile/);
  });

  test('показывает скелет резюме при проверке статуса', async ({
    authenticatedPage,
  }) => {
    const resumeRequestPromise = authenticatedPage
      .waitForRequest(
        (request) =>
          request.url().includes('/api/backend/files/resume') &&
          request.method() === 'GET',
        { timeout: 5000 }
      )
      .catch(() => null);

    await authenticatedPage.goto('/dashboard?tab=profile');

    const resumeRequest = await resumeRequestPromise;
    if (resumeRequest) {
      await expect(
        authenticatedPage.getByTestId('resume-status-skeleton')
      ).toBeVisible();
    } else {
      await expect(
        authenticatedPage.getByText('Резюме', { exact: true })
      ).toBeVisible();
      await expect(
        authenticatedPage.getByTestId('resume-status-skeleton')
      ).toHaveCount(0);
    }
  });
});
