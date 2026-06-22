import {
  extractErrorMessageFromResponse,
  reportServerError,
} from "@/lib/apiInterceptor";

// Интерфейс для тарифа от API
export interface TariffFromAPI {
  id: string;
  name: string;
  display_name: string;
  tariff_type: "monthly" | "one_time";
  price: number;
  price_display: string;
  price_period: string | null;
  minutes: number;
  minutes_display: string;
  subtitle: string;
  main_description: string;
  features: string[];
  is_popular: boolean;
  button_text: string;
  is_current: boolean;
}

// Ответ от API
export interface TariffsResponse {
  monthly_plans: TariffFromAPI[];
  one_time_packages: TariffFromAPI[];
  current_plan: {
    name: string;
    minutes: number;
  } | null;
}

// Функция для получения тарифов
export const getTariffs = async (): Promise<TariffsResponse> => {
  const response = await fetch("/api/backend/tariffs", {
    method: "GET",
    credentials: "include", // Используем cookie-based авторизацию
    headers: {
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    const errorMessage =
      (await extractErrorMessageFromResponse(response)) ||
      `HTTP error! status: ${response.status}`;
    reportServerError(response.status, errorMessage);
    throw new Error(errorMessage);
  }

  return response.json();
};
