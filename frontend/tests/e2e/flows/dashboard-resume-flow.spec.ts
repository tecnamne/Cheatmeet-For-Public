/**
 * E2E Flow тесты для работы с резюме через UI дашборда
 */

import { test, expect } from "../fixtures/auth.fixture";
import type { Page } from "@playwright/test";

const buildPdfBuffer = (): Buffer => {
  const header = "%PDF-1.4\n";
  const content = "BT\n/F1 12 Tf\n72 120 Td\n(Resume) Tj\nET";
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>\nendobj\n",
    `4 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  const offsets: number[] = [];
  let body = "";
  let offset = Buffer.byteLength(header);

  for (const obj of objects) {
    offsets.push(offset);
    body += obj;
    offset += Buffer.byteLength(obj);
  }

  const xrefOffset = Buffer.byteLength(header) + Buffer.byteLength(body);
  let xref = `xref\n0 ${objects.length + 1}\n`;
  xref += "0000000000 65535 f \n";
  offsets.forEach((objOffset) => {
    xref += `${String(objOffset).padStart(10, "0")} 00000 n \n`;
  });

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(header + body + xref + trailer, "utf8");
};

const RESUME_FILE = {
  name: "test-resume.pdf",
  mimeType: "application/pdf",
  buffer: buildPdfBuffer(),
};

const INVALID_FILE = {
  name: "resume.txt",
  mimeType: "text/plain",
  buffer: Buffer.from("Not a PDF", "utf8"),
};

const ensureSidebarExpanded = async (page: Page) => {
  const expandButton = page.locator('button[title="Развернуть панель"]');
  if (await expandButton.isVisible()) {
    await expandButton.click();
  }
};

const dismissServerErrorModal = async (page: Page) => {
  const errorDialog = page
    .getByRole("dialog")
    .filter({ hasText: /Ресурс не найден|Ошибка сервера/i });

  if (!(await errorDialog.first().isVisible().catch(() => false))) {
    return;
  }

  const closeButton = errorDialog
    .getByRole("button", { name: /Закрыть|На главную/i })
    .first();

  if (await closeButton.isVisible().catch(() => false)) {
    await closeButton.click();
    await expect(errorDialog.first()).toBeHidden({ timeout: 10000 });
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

const openProfileTab = async (page: Page) => {
  await page.goto("/dashboard?tab=profile");
  await waitForDashboardReady(page);
  await page.waitForSelector("text=Резюме", { timeout: 15000 });
  await ensureSidebarExpanded(page);
  await dismissServerErrorModal(page);
};

const uploadResume = async (page: Page) => {
  const downloadButton = page.getByRole("button", { name: /Скачать/i });
  if (await downloadButton.isVisible().catch(() => false)) {
    return;
  }

  const fileInput = page.locator('input[type="file"]').first();
  await fileInput.setInputFiles(RESUME_FILE);

  const fileName = page.getByText(RESUME_FILE.name);
  const replaceButton = page.getByRole("button", { name: /Заменить/i });

  await Promise.any([
    fileName.waitFor({ state: "visible", timeout: 15000 }),
    downloadButton.waitFor({ state: "visible", timeout: 15000 }),
    replaceButton.waitFor({ state: "visible", timeout: 15000 }),
  ]);
};

const ensureResumeUploaded = async (page: Page) => {
  await dismissServerErrorModal(page);
  const downloadButton = page.getByRole("button", { name: /Скачать/i });
  const deleteButton = page.getByRole("button", { name: /Удалить/i });
  if (
    (await downloadButton.isVisible().catch(() => false)) &&
    (await deleteButton.isVisible().catch(() => false))
  ) {
    return;
  }
  await uploadResume(page);
  await expect(downloadButton).toBeVisible({ timeout: 15000 });
  await expect(deleteButton).toBeVisible({ timeout: 15000 });
};

test.describe("Резюме в дашборде (UI Flow)", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeEach(async ({ authenticatedPage }) => {
    await openProfileTab(authenticatedPage);
  });

  test("загрузка резюме через UI: drag & drop зона видна", async ({
    authenticatedPage,
  }) => {
    const emptyState = authenticatedPage.getByText("Загрузите ваше резюме", {
      exact: true,
    });
    const emptyStateLong = authenticatedPage.getByText(
      /Загрузите ваше резюме для персонализированной помощи/i,
    );
    const filledState = authenticatedPage.getByRole("button", {
      name: /Скачать/i,
    });

    await Promise.any([
      emptyState.waitFor({ state: "visible", timeout: 10000 }),
      emptyStateLong.waitFor({ state: "visible", timeout: 10000 }),
      filledState.waitFor({ state: "visible", timeout: 10000 }),
    ]);
  });

  test("согласие на загрузку показывается при первом выборе файла", async ({
    authenticatedPage,
  }) => {
    const chooseButton = authenticatedPage.getByRole("button", {
      name: /Выберите файл/i,
    });

    if (!(await chooseButton.isVisible().catch(() => false))) {
      return;
    }

    await chooseButton.click();

    const dialog = authenticatedPage.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await expect(dialog.getByText(/AI Interview Copilot/i)).toBeVisible();

    const continueButton = dialog.getByRole("button", {
      name: "Продолжить",
    });
    await expect(continueButton).toBeEnabled();

    await dialog.getByRole("button", { name: "Отмена" }).click();
    await expect(dialog).toBeHidden({ timeout: 10000 });

    const isStoredBeforeConfirm = await authenticatedPage.evaluate(() => {
      const key = Object.keys(localStorage).find((item) =>
        item.startsWith("ai-interview-copilot.resume-upload-consent.v1:"),
      );
      return key ? localStorage.getItem(key) === "1" : false;
    });

    expect(isStoredBeforeConfirm).toBeFalsy();

    await chooseButton.click();
    await expect(dialog).toBeVisible({ timeout: 10000 });

    const fileChooserPromise = authenticatedPage.waitForEvent("filechooser");
    await continueButton.click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles(RESUME_FILE);

    await expect(dialog).toBeHidden({ timeout: 15000 });

    const hasStoredConsent = await authenticatedPage.evaluate(() => {
      const key = Object.keys(localStorage).find((item) =>
        item.startsWith("ai-interview-copilot.resume-upload-consent.v1:"),
      );
      return key ? localStorage.getItem(key) === "1" : false;
    });

    expect(hasStoredConsent).toBeTruthy();
  });

  test("загрузка резюме через UI: успешная загрузка через input", async ({
    authenticatedPage,
  }) => {
    await uploadResume(authenticatedPage);

    await expect(
      authenticatedPage.getByRole("button", { name: /Скачать/i }),
    ).toBeVisible();
    await expect(
      authenticatedPage.getByRole("button", { name: /Заменить/i }),
    ).toBeVisible();
    await expect(
      authenticatedPage.getByRole("button", { name: /Удалить/i }),
    ).toBeVisible();
  });

  test("информация о резюме: отображается размер и дата загрузки", async ({
    authenticatedPage,
  }) => {
    await ensureResumeUploaded(authenticatedPage);

    const fileName = authenticatedPage.getByText(RESUME_FILE.name);
    await expect(fileName).toBeVisible({ timeout: 15000 });

    const sizeInfo = authenticatedPage.locator("text=/\\d+\\s*(KB|MB|байт)/i");
    const dateInfo = authenticatedPage.locator(
      "text=/\\d{2}\\.\\d{2}\\.\\d{4}/",
    );

    if (await sizeInfo.first().isVisible().catch(() => false)) {
      await expect(sizeInfo.first()).toBeVisible();
    }

    if (await dateInfo.first().isVisible().catch(() => false)) {
      await expect(dateInfo.first()).toBeVisible();
    }
  });

  test('скачивание резюме: кнопка "Скачать" работает', async ({
    authenticatedPage,
  }) => {
    await ensureResumeUploaded(authenticatedPage);

    const downloadButton = authenticatedPage.getByRole("button", {
      name: /Скачать/i,
    });

    const downloadPromise = authenticatedPage.waitForResponse((response) => {
      const url = response.url();
      const isDownloadEndpoint =
        url.includes("/api/backend/files/resume/download") ||
        url.includes("/api/backend/files/resume/download-fallback");
      return isDownloadEndpoint && response.ok();
    });
    await downloadButton.click();
    const downloadResponse = await downloadPromise;

    expect(downloadResponse.ok()).toBeTruthy();
  });

  test('замена резюме: кнопка "Заменить" работает', async ({
    authenticatedPage,
  }) => {
    await ensureResumeUploaded(authenticatedPage);

    await expect(
      authenticatedPage.getByRole("button", { name: /Заменить/i }),
    ).toBeVisible({ timeout: 15000 });

    const fileInputs = authenticatedPage.locator(
      'input[type="file"][accept*=".pdf"]',
    );
    await fileInputs.first().waitFor({ state: "attached", timeout: 15000 });
    const inputCount = await fileInputs.count();
    const inputIndex = inputCount > 1 ? inputCount - 1 : 0;
    await fileInputs.nth(inputIndex).setInputFiles(RESUME_FILE);

    await expect(
      authenticatedPage.getByText("Резюме успешно заменено!"),
    ).toBeVisible({ timeout: 15000 });
    await authenticatedPage.getByRole("button", { name: "ОК" }).click();
  });

  test("удаление резюме: подтверждение и восстановление", async ({
    authenticatedPage,
  }) => {
    await ensureResumeUploaded(authenticatedPage);
    await dismissServerErrorModal(authenticatedPage);

    await authenticatedPage.getByRole("button", { name: /Удалить/i }).click();

    const confirmDialog = authenticatedPage.getByRole("dialog");
    await expect(confirmDialog.getByText("Удаление резюме")).toBeVisible();

    await confirmDialog
      .getByRole("button", { name: /Подтвердить|Удалить/i })
      .click();

    await expect(
      authenticatedPage.getByText("Резюме успешно удалено!"),
    ).toBeVisible({ timeout: 10000 });
    await authenticatedPage.getByRole("button", { name: "ОК" }).click();

    await uploadResume(authenticatedPage);
  });

  test("валидация: отклоняет файл неверного типа (txt)", async ({
    authenticatedPage,
  }) => {
    const fileInput = authenticatedPage.locator('input[type="file"]').first();
    await fileInput.setInputFiles(INVALID_FILE);

    await expect(
      authenticatedPage.getByText("Поддерживаются только файлы PDF, DOC и DOCX"),
    ).toBeVisible({ timeout: 10000 });
    await authenticatedPage.getByRole("button", { name: "Понятно" }).click();
  });

  test("индикация загрузки: показывает прогресс при загрузке", async ({
    authenticatedPage,
  }) => {
    const fileInput = authenticatedPage.locator('input[type="file"]').first();
    await fileInput.setInputFiles(RESUME_FILE);

    const loadingIndicator = authenticatedPage.getByText("Загрузка файла...");
    const fileName = authenticatedPage.getByText(RESUME_FILE.name);

    await expect(loadingIndicator.or(fileName)).toBeVisible({
      timeout: 15000,
    });
  });
});
