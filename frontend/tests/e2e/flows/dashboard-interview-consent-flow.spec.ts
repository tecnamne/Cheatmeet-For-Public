/**
 * E2E тест согласия перед стартом интервью
 */

import { test, expect } from "../fixtures/auth.fixture";
import type { Page } from "@playwright/test";

const waitForDashboardReady = async (page: Page) => {
  const authLoading = page.getByText(
    /Инициализация авторизации|Проверяем авторизацию/i,
  );
  if (await authLoading.isVisible()) {
    await expect(authLoading).toBeHidden({ timeout: 20000 });
  }
};

test.describe("Новое интервью (согласие)", () => {
  test("показывает согласие перед стартом интервью", async ({
    authenticatedPage,
  }) => {
    await authenticatedPage.addInitScript(() => {
      Object.keys(localStorage).forEach((key) => {
        if (key.startsWith("ai-interview-copilot.interview-consent.v1:")) {
          localStorage.removeItem(key);
        }
      });
    });

    await authenticatedPage.goto("/dashboard?tab=interview");
    await waitForDashboardReady(authenticatedPage);

    const positionInput = authenticatedPage.getByLabel(/Позиция/i);
    await positionInput.fill("QA Engineer");

    const submitButton = authenticatedPage.getByRole("button", {
      name: /Перейти к интервью/i,
    });
    await submitButton.click();

    const dialog = authenticatedPage.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await expect(
      dialog.getByText(/Напоминание об ответственности/i).first(),
    ).toBeVisible();

    const agreementLink = dialog.getByRole("link", {
      name: /пользовательск/i,
    });
    await expect(agreementLink).toHaveAttribute("target", "_blank");

    const continueButton = dialog.getByRole("button", {
      name: "Продолжить",
    });
    await expect(continueButton).toBeEnabled();

    await dialog.getByRole("button", { name: "Отмена" }).click();
    await expect(dialog).toBeHidden({ timeout: 10000 });

    const isStoredBeforeConfirm = await authenticatedPage.evaluate(() => {
      const key = Object.keys(localStorage).find((item) =>
        item.startsWith("ai-interview-copilot.interview-consent.v1:"),
      );
      return key ? localStorage.getItem(key) === "1" : false;
    });

    expect(isStoredBeforeConfirm).toBeFalsy();

    await submitButton.click();
    await expect(dialog).toBeVisible({ timeout: 10000 });
  });
});
