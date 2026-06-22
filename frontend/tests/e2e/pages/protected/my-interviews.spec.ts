/**
 * E2E тесты вкладки "Мои собеседования" (UI)
 */

import { test, expect } from "../../../fixtures/auth.fixture";
import type { Page, Locator } from "@playwright/test";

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

const openMyInterviews = async (page: Page) => {
  await page.goto("/dashboard?tab=my-interviews");
  await waitForDashboardReady(page);
  await page.waitForSelector("text=Мои собеседования", { timeout: 20000 });
  await ensureSidebarExpanded(page);
};

const openCreateModal = async (page: Page) => {
  const openCreateButton = page
    .getByRole("button", { name: "Новое собеседование" })
    .first();
  await openCreateButton.click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  return dialog;
};

const selectFirstStage = async (page: Page, dialog: Locator) => {
  const loadingText = dialog.getByText("Загружаем этапы...");
  if (await loadingText.isVisible()) {
    await expect(loadingText).toBeHidden({ timeout: 15000 });
  }

  await dialog.getByLabel("Этап интервью").click();

  const stageOption = page.getByRole("option", {
    name: /^(?!Выберите этап$).+/,
  });
  await expect(stageOption.first()).toBeVisible({ timeout: 10000 });
  await stageOption.first().click();
};

const createProject = async (page: Page, vacancyUrl: string) => {
  const dialog = await openCreateModal(page);

  await dialog.getByLabel("URL вакансии").fill(vacancyUrl);
  await selectFirstStage(page, dialog);

  await dialog.getByRole("button", { name: "Создать" }).click();
  await expect(
    page.getByRole("button", { name: "Назад к списку" }),
  ).toBeVisible({ timeout: 20000 });
};

const deleteCurrentProject = async (page: Page) => {
  await page.getByTitle("Удалить проект").click();

  const confirmDialog = page.getByRole("dialog");
  await expect(confirmDialog.getByText("Удаление проекта")).toBeVisible();
  await confirmDialog.getByRole("button", { name: "Удалить" }).click();

  await expect(
    page.getByRole("button", { name: "Новое собеседование" }),
  ).toBeVisible({ timeout: 15000 });
};

test.describe("Мои собеседования (UI)", () => {
  test("отображает проект и открывает детальный просмотр", async ({
    authenticatedPage,
  }) => {
    let projectCreated = false;
    const vacancyUrl = `https://example.com/vacancy-${Date.now()}`;

    try {
      await openMyInterviews(authenticatedPage);
      await createProject(authenticatedPage, vacancyUrl);
      projectCreated = true;

      await authenticatedPage
        .getByRole("button", { name: "Назад к списку" })
        .click();

      const projectCard = authenticatedPage.getByRole("article").first();
      await expect(projectCard).toBeVisible({ timeout: 15000 });
      await projectCard.click();

      await expect(
        authenticatedPage.getByRole("button", { name: "Назад к списку" }),
      ).toBeVisible({ timeout: 15000 });
    } finally {
      if (projectCreated) {
        const deleteButton = authenticatedPage.getByTitle("Удалить проект");
        if (!(await deleteButton.isVisible())) {
          const projectCard = authenticatedPage.getByRole("article").first();
          if (await projectCard.isVisible()) {
            await projectCard.click();
          }
        }
        if (await deleteButton.isVisible()) {
          await deleteCurrentProject(authenticatedPage);
        }
      }
    }
  });

  test("валидирует обязательные поля в модалке создания", async ({
    authenticatedPage,
  }) => {
    await openMyInterviews(authenticatedPage);

    const dialog = await openCreateModal(authenticatedPage);
    await dialog.getByRole("button", { name: "Создать" }).click();

    await expect(
      dialog.getByText("Укажите ссылку или текст вакансии").first(),
    ).toBeVisible();
    await expect(
      dialog.getByText("Укажите этап интервью").first(),
    ).toBeVisible();

    await dialog.getByRole("button", { name: "Отмена" }).click();
    await expect(dialog).toBeHidden();
  });

  test("создаёт проект через UI и открывает детали", async ({
    authenticatedPage,
  }) => {
    let projectCreated = false;
    const vacancyUrl = `https://example.com/vacancy-${Date.now()}`;

    try {
      await openMyInterviews(authenticatedPage);
      await createProject(authenticatedPage, vacancyUrl);
      projectCreated = true;

      await expect(
        authenticatedPage.getByText("Информация о вакансии"),
      ).toBeVisible({ timeout: 20000 });

      await authenticatedPage
        .getByRole("button", { name: "Развернуть" })
        .first()
        .click();

      await expect(
        authenticatedPage.getByRole("link", { name: vacancyUrl }),
      ).toBeVisible({ timeout: 15000 });
    } finally {
      if (projectCreated) {
        const deleteButton = authenticatedPage.getByTitle("Удалить проект");
        if (await deleteButton.isVisible()) {
          await deleteCurrentProject(authenticatedPage);
        }
      }
    }
  });
});
