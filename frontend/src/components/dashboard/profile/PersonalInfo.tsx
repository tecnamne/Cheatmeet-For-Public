import React, { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import FormInput from "../forms/FormInput";
import FormTextarea from "../forms/FormTextarea";
import { AlertDialog } from "@/components/modals";
import type { UserProfile } from "../types/profile";
import {
  updateUserProfile,
  UserProfileUpdateData,
} from "../../../services/profileApi";
import {
  personalInfoSchema,
  type PersonalInfoFormData,
} from "@/lib/validations/auth";
import { useAnalytics } from "@/hooks/useAnalytics";

interface PersonalInfoProps {
  userProfile: UserProfile;
  onUpdate: (field: string, value: string) => void;
}

const PersonalInfo: React.FC<PersonalInfoProps> = ({
  userProfile,
  onUpdate,
}) => {
  // Флаг для определения, были ли оригинальные данные инициализированы
  const [isInitialized, setIsInitialized] = useState(false);

  // Состояние для кнопки сохранения
  const [isSaving, setIsSaving] = useState(false);

  // Состояние для модальных окон
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [errorDetails, setErrorDetails] = useState("");

  // Аналитика
  const { track } = useAnalytics();

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
    setValue,
    watch,
  } = useForm<PersonalInfoFormData>({
    resolver: zodResolver(personalInfoSchema),
    mode: "onBlur",
    defaultValues: {
      name: userProfile.name || "",
      experience: userProfile.experience || "",
    },
  });

  // Подписываемся на изменения формы и обновляем родительский компонент
  const watchedName = watch("name");
  const watchedExperience = watch("experience");

  useEffect(() => {
    if (watchedName !== undefined) {
      onUpdate("name", watchedName);
    }
  }, [watchedName, onUpdate]);

  useEffect(() => {
    if (watchedExperience !== undefined) {
      onUpdate("experience", watchedExperience);
    }
  }, [watchedExperience, onUpdate]);

  // Инициализируем оригинальные данные только при первой загрузке
  useEffect(() => {
    if (
      !isInitialized &&
      (userProfile.name || userProfile.email || userProfile.experience)
    ) {
      setIsInitialized(true);

      // Обновляем значения формы
      setValue("name", userProfile.name || "");
      setValue("experience", userProfile.experience || "");
    }
  }, [
    userProfile.name,
    userProfile.email,
    userProfile.experience,
    isInitialized,
    setValue,
  ]);

  // Обработчики фокуса полей
  const handleNameFocus = () => {
    track("dash_profile_name_field_clicked", {
      field_name: "name",
    });
  };

  const handleExperienceFocus = () => {
    track("dash_profile_experience_field_clicked", {
      field_name: "experience_description",
    });
  };

  const onFormSubmit = async (data: PersonalInfoFormData) => {
    if (!isDirty || isSaving) return;

    // Трекаем клик по кнопке сохранения
    track("dash_profile_save_clicked", {
      button_id: "save_profile",
    });

    try {
      setIsSaving(true);

      // Отправляем только поля, которые поддерживает API (name и experience)
      const updatedData: UserProfileUpdateData = {
        name: data.name,
        experience: data.experience,
      };

      console.log("Saving personal info:", updatedData);

      // Вызываем API для обновления профиля
      await updateUserProfile(updatedData);

      console.log("Personal info saved successfully!");

      // Трекаем успешное сохранение
      track("dash_profile_save_completed", {
        result: "success",
      });

      // Показываем модальное окно об успешном сохранении
      setShowSuccessModal(true);
    } catch (error) {
      console.error("Failed to save personal info:", error);

      // Обработка различных типов ошибок
      let errorMsg = "";
      if (error instanceof Error) {
        if (error.message.includes("Unauthorized")) {
          setErrorMessage("Ошибка авторизации");
          setErrorDetails(
            "Ваша сессия истекла. Пожалуйста, войдите в систему заново.",
          );
          errorMsg = "Unauthorized";
        } else if (
          error.message.includes("Failed to fetch") ||
          error.message.includes("NetworkError")
        ) {
          setErrorMessage("Ошибка подключения");
          setErrorDetails(
            "Не удалось подключиться к серверу. Проверьте подключение к интернету.",
          );
          errorMsg = error.message;
        } else {
          setErrorMessage("Ошибка сохранения");
          setErrorDetails(
            error.message ||
              "Произошла неизвестная ошибка при сохранении данных.",
          );
          errorMsg = error.message;
        }
      } else {
        setErrorMessage("Ошибка сохранения");
        setErrorDetails("Произошла неизвестная ошибка при сохранении данных.");
        errorMsg = "Unknown error";
      }

      // Трекаем ошибку сохранения
      track("dash_profile_save_failed", {
        result: "error",
        error: errorMsg,
        error_type: error instanceof Error ? error.name : "UnknownError",
      });

      setShowErrorModal(true);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormInput
          label="Ваше имя"
          placeholder="Введите ваше имя"
          disabled={isSaving}
          {...register("name")}
          onFocus={handleNameFocus}
          error={errors.name?.message}
        />

        <FormTextarea
          label="Опишите здесь опыт работы своими словами"
          placeholder="Расскажите о своём опыте работы, проектах и достижениях..."
          rows={4}
          className="md:col-span-2"
          disabled={isSaving}
          {...register("experience")}
          onFocus={handleExperienceFocus}
          error={errors.experience?.message}
        />
      </div>

      {/* Кнопка сохранения */}
      <div className="flex justify-end items-center pt-4">
        <button
          type="submit"
          disabled={!isDirty || isSaving}
          className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${
            isDirty && !isSaving
              ? "bg-cyan-500 hover:bg-cyan-400 text-white cursor-pointer shadow-lg hover:shadow-cyan-500/25"
              : "bg-gray-600 text-gray-400 cursor-not-allowed"
          }`}
        >
          {isSaving ? (
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
              Сохранение...
            </div>
          ) : (
            "Сохранить профиль"
          )}
        </button>
      </div>

      {/* Модальные окна для уведомлений */}
      <AlertDialog
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Профиль сохранён"
        message="Ваши данные успешно обновлены на сервере."
        tone="success"
      />

      <AlertDialog
        isOpen={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title={errorMessage}
        message={errorDetails}
        tone="error"
      />
    </form>
  );
};

export default PersonalInfo;
