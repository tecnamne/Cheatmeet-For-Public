/**
 * E2E Flow тесты для смены пароля через UI дашборда
 */

import { test, expect } from "../fixtures/auth.fixture";
import type { Page } from "@playwright/test";

const CURRENT_PASSWORD = process.env.TEST_USER_PASSWORD;

if (!CURRENT_PASSWORD) {
  throw new Error(
    "TEST_USER_PASSWORD должен быть указан для тестов смены пароля",
  );
}

const DEFAULT_NEW_PASSWORD = "NewSecurePass123";
const NEW_PASSWORD =
  CURRENT_PASSWORD === DEFAULT_NEW_PASSWORD
    ? `${DEFAULT_NEW_PASSWORD}4`
    : DEFAULT_NEW_PASSWORD;

const ensureSidebarExpanded = async (page: Page) => {
  const expandButton = page.locator('button[title="Развернуть панель"]');
  if (await expandButton.isVisible()) {
    await expandButton.click();
  }
};

const waitForDashboardReady = async (page: Page) => {
  const authLoading = page.getByText(
    /Инициализация авторизации|Проверяем авторизацию/i,
  );
  if (await authLoading.isVisible()) {
    await expect(authLoading).toBeHidden({ timeout: 20000 });
  }
};

const openChangePasswordModal = async (page: Page) => {
  await waitForDashboardReady(page);
  await ensureSidebarExpanded(page);

  const kebabButton = page.locator("#profile-kebab-button").first();
  await kebabButton.waitFor({ state: "visible", timeout: 20000 });
  await kebabButton.click();

  const menuItem = page.getByRole("menuitem", { name: "Смена пароля" });
  await menuItem.click();
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: 10000 });
};

const waitForPasswordResult = async (
  page: Page,
  dialog: ReturnType<Page["getByRole"]>,
) => {
  const successState = dialog.getByText("Пароль изменен", { exact: true });
  const errorDialog = page
    .getByRole("dialog")
    .filter({ hasText: /Ошибка/ })
    .first();
  const inlineError = dialog.getByText(/ошибк|неверн|required|invalid/i);

  const outcome = await Promise.race([
    successState.waitFor({ state: "visible", timeout: 20000 }).then(() => "success"),
    errorDialog.waitFor({ state: "visible", timeout: 20000 }).then(() => "errorDialog"),
    inlineError.waitFor({ state: "visible", timeout: 20000 }).then(() => "errorInline"),
  ]);

  return { outcome, successState, errorDialog, inlineError };
};

test.describe("Смена пароля в дашборде (UI Flow)", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeEach(async ({ authenticatedPage }) => {
    await authenticatedPage.goto("/dashboard");
    await authenticatedPage.waitForURL(/\/dashboard|\/login/, {
      timeout: 15000,
    });
    if (authenticatedPage.url().includes("/login")) {
      throw new Error("Авторизация не выполнена: страница логина");
    }
    await openChangePasswordModal(authenticatedPage);
  });

  test("форма смены пароля: все поля видны и доступны", async ({
    authenticatedPage,
  }) => {
    const dialog = authenticatedPage.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await expect(
      dialog.getByText("Смена пароля", { exact: true }),
    ).toBeVisible();

    await expect(dialog.getByLabel("Текущий пароль")).toBeVisible();
    await expect(
      dialog.getByLabel("Новый пароль", { exact: true }),
    ).toBeVisible();
    await expect(
      dialog.getByLabel("Подтвердите новый пароль", { exact: true }),
    ).toBeVisible();
  });

  test("смена пароля: успешная смена и возврат обратно", async ({
    authenticatedPage,
  }) => {
    await authenticatedPage.getByLabel("Текущий пароль").fill(CURRENT_PASSWORD);
    await authenticatedPage
      .getByLabel("Новый пароль", { exact: true })
      .fill(NEW_PASSWORD);
    await authenticatedPage
      .getByLabel("Подтвердите новый пароль", { exact: true })
      .fill(NEW_PASSWORD);

    await authenticatedPage
      .getByRole("button", { name: "Изменить пароль" })
      .click();

    const dialog = authenticatedPage.getByRole("dialog");
    const { outcome, successState, errorDialog, inlineError } =
      await waitForPasswordResult(authenticatedPage, dialog);

    if (outcome !== "success") {
      const errorText =
        outcome === "errorDialog"
          ? await errorDialog.textContent()
          : await inlineError.textContent();
      throw new Error(
        `Смена пароля завершилась ошибкой: ${errorText || "Неизвестная ошибка"}`,
      );
    }

    await expect(successState).toBeVisible({ timeout: 15000 });
    await expect(dialog).toBeHidden({ timeout: 15000 });

    await openChangePasswordModal(authenticatedPage);

    await authenticatedPage.getByLabel("Текущий пароль").fill(NEW_PASSWORD);
    await authenticatedPage
      .getByLabel("Новый пароль", { exact: true })
      .fill(CURRENT_PASSWORD);
    await authenticatedPage
      .getByLabel("Подтвердите новый пароль", { exact: true })
      .fill(CURRENT_PASSWORD);

    await authenticatedPage
      .getByRole("button", { name: "Изменить пароль" })
      .click();

    const finalDialog = authenticatedPage.getByRole("dialog");
    const finalResult = await waitForPasswordResult(
      authenticatedPage,
      finalDialog,
    );

    if (finalResult.outcome !== "success") {
      const errorText =
        finalResult.outcome === "errorDialog"
          ? await finalResult.errorDialog.textContent()
          : await finalResult.inlineError.textContent();
      throw new Error(
        `Возврат пароля завершился ошибкой: ${errorText || "Неизвестная ошибка"}`,
      );
    }

    await expect(
      finalDialog.getByText("Пароль изменен", { exact: true }),
    ).toBeVisible({ timeout: 15000 });
  });

  test("валидация: отклоняет неверный текущий пароль", async ({
    authenticatedPage,
  }) => {
    await authenticatedPage
      .getByLabel("Текущий пароль")
      .fill("wrongpassword123");
    await authenticatedPage
      .getByLabel("Новый пароль", { exact: true })
      .fill(NEW_PASSWORD);
    await authenticatedPage
      .getByLabel("Подтвердите новый пароль", { exact: true })
      .fill(NEW_PASSWORD);

    await authenticatedPage
      .getByRole("button", { name: "Изменить пароль" })
      .click();

    const dialog = authenticatedPage.getByRole("dialog");
    const errorDialog = authenticatedPage
      .getByRole("dialog")
      .filter({ hasText: /Ошибка/ })
      .first();
    const inlineError = dialog.getByText(/неверн|ошибк|required|invalid/i);

    await Promise.any([
      errorDialog.waitFor({ state: "visible", timeout: 15000 }),
      inlineError.waitFor({ state: "visible", timeout: 15000 }),
    ]);
  });

  test("валидация: отклоняет слабый новый пароль", async ({
    authenticatedPage,
  }) => {
    await authenticatedPage.getByLabel("Текущий пароль").fill(CURRENT_PASSWORD);
    await authenticatedPage
      .getByLabel("Новый пароль", { exact: true })
      .fill("123");
    await authenticatedPage
      .getByLabel("Подтвердите новый пароль", { exact: true })
      .fill("123");

    await authenticatedPage
      .getByRole("button", { name: "Изменить пароль" })
      .click();

    await expect(
      authenticatedPage
        .getByText("Пароль должен содержать минимум 8 символов")
        .first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("валидация: пароли не совпадают", async ({ authenticatedPage }) => {
    await authenticatedPage.getByLabel("Текущий пароль").fill(CURRENT_PASSWORD);
    await authenticatedPage
      .getByLabel("Новый пароль", { exact: true })
      .fill(NEW_PASSWORD);
    await authenticatedPage
      .getByLabel("Подтвердите новый пароль", { exact: true })
      .fill("DifferentPassword123");

    await authenticatedPage
      .getByRole("button", { name: "Изменить пароль" })
      .click();

    await expect(
      authenticatedPage.getByText("Пароли не совпадают"),
    ).toBeVisible({ timeout: 10000 });
  });

  test('показ/скрытие пароля: переключатели работают', async ({ authenticatedPage }) => {
    const toggleButtons = authenticatedPage.locator(
      'button[aria-label*="показать"], button[aria-label*="password"], button:has(svg[data-testid*="Visibility"])',
    );

    const hasToggleButtons = (await toggleButtons.count()) > 0;
    if (
      hasToggleButtons &&
      (await toggleButtons.first().isVisible({ timeout: 3000 }))
    ) {
      const firstPasswordField = authenticatedPage
        .locator('input[type="password"]')
        .first();

      await expect(firstPasswordField).toHaveAttribute("type", "password");

      await toggleButtons.first().click();
      await authenticatedPage.waitForTimeout(300);

      const updatedField = authenticatedPage.locator("input").first();
      await expect(updatedField).toHaveAttribute("type", "text");

      await toggleButtons.first().click();
      await authenticatedPage.waitForTimeout(300);
      await expect(updatedField).toHaveAttribute("type", "password");
    } else {
      test.skip();
    }
  });

  test.skip('кнопка отключена при пустых полях', async ({ authenticatedPage }) => {
    // SKIP: В текущей реализации кнопка не отключается при пустых полях
    // (валидация происходит при отправке формы)

    await authenticatedPage.keyboard.press('Escape');
    await authenticatedPage.waitForTimeout(500);

    const kebabButton = authenticatedPage
      .locator('button[aria-label="More options"], button:has(svg[data-testid="MoreVertIcon"])')
      .first();
    await kebabButton.click();
    await authenticatedPage.waitForTimeout(500);
    await authenticatedPage.click('text="Смена пароля"');
    await authenticatedPage.waitForTimeout(500);

    const submitButton = authenticatedPage
      .locator('button:has-text("Изменить пароль")')
      .first();

    await expect(submitButton).toBeDisabled({ timeout: 3000 });
  });
});
