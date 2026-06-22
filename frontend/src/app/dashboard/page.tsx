"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  Suspense,
} from "react";
import { useRouter } from "next/navigation";
import DashboardLayoutMUI from "../../components/dashboard/layout/DashboardLayoutMUI";
import ProfileContentMUI from "../../components/dashboard/content/ProfileContentMUI";
import { AlertDialog, ConfirmDialog } from "@/components/modals";
import type { UserProfile } from "../../components/dashboard/types/profile";
import type { MenuItem } from "../../components/dashboard/types/menu";
import { useAuth } from "../../hooks/useAuth";
import { useSessionHistoryCache } from "../../hooks/useSessionHistoryCache";
import { useActiveSessionsContext } from "../../components/ActiveSessionsProvider";
import { useCombinedSessions } from "../../hooks/useCombinedSessions";
import { secureFetch } from "../../lib/secureFetch";
import { useAnalytics } from "../../hooks/useAnalytics";

// Импорты компонентов настроек
import PastInterviewsContentMUI from "../../components/dashboard/content/PastInterviewsContentMUI";
import MyInterviewsContentMUI from "../../components/dashboard/content/MyInterviewsContentMUI";
import ProjectDetailView from "../../components/dashboard/content/ProjectDetailView";
import InterviewFormMUI from "../../components/dashboard/interview/InterviewFormMUI";
import { type InterviewSession } from "../../components/dashboard/types/profile"; // Импорты модальных окон
import ChangePasswordModal from "../../components/dashboard/modals/ChangePasswordModal";
import ChangeEmailModal from "../../components/dashboard/modals/ChangeEmailModal";
import DeleteAccountModal from "../../components/dashboard/modals/DeleteAccountModal";

function DashboardContent() {
  const router = useRouter();
  const {
    user,
    profile,
    isLoading: authLoading,
    isAuthenticated: authAuthenticated,
  } = useAuth(); // Основная система авторизации + профиль
  const { track } = useAnalytics();

  // Автономная система кэширования истории интервью
  const {
    sessions: completedSessions,
    isLoading: isLoadingHistory,
    error: sessionHistoryError,
    refreshHistory,
  } = useSessionHistoryCache();

  // Отдельная система для активных сессий
  const { activeSessions, loadActiveSessions } = useActiveSessionsContext();

  // Объединение данных
  const { allSessions } = useCombinedSessions(
    activeSessions,
    completedSessions,
  );

  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [userProfile, setUserProfile] = useState<UserProfile>({
    name: "",
    email: "",
    experience: "",
    resume: null,
    resumeFilename: null,
    resumeInfo: null,
    plan: "free",
    minutesRemaining: 0,
  });
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isResumeStatusLoading, setIsResumeStatusLoading] = useState(false);
  // Состояние загрузки сессий - false если данные есть из кэша
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [interviewSessions, setInterviewSessions] = useState<
    InterviewSession[]
  >([]);

  // Состояние для URL-роутинга проектов
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null,
  );

  // Состояние для модальных окон профиля
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] =
    useState(false);
  const [isChangeEmailModalOpen, setIsChangeEmailModalOpen] = useState(false);
  const [isDeleteAccountModalOpen, setIsDeleteAccountModalOpen] =
    useState(false);

  // Состояние для модальных окон
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {},
  });

  const [infoModal, setInfoModal] = useState<{
    isOpen: boolean;
    title?: string;
    message: string;
    type: "info" | "success" | "warning" | "error";
  }>({
    isOpen: false,
    message: "",
    type: "info",
  });

  // Подавляем ошибки от браузерных расширений
  useEffect(() => {
    const originalError = console.error;
    console.error = (...args) => {
      // Игнорируем ошибки расширений и React ошибки разработки
      const message = args[0]?.toString?.() || "";
      if (
        message.includes("disconnected port object") ||
        message.includes("Maximum update depth") ||
        message.includes("Warning:")
      ) {
        return; // Игнорируем эти ошибки
      }
      originalError.apply(console, args);
    };

    return () => {
      console.error = originalError;
    };
  }, []);

  const [activeTab, setActiveTab] = useState(() => {
    // Инициализируем activeTab сразу с правильным значением
    if (typeof window === "undefined") return "interview";

    const validTabs = [
      "interview",
      "my-interviews",
      "past-interviews",
      "profile",
      "logout",
    ];

    // Проверяем localStorage при инициализации
    const tabFromStorage = localStorage.getItem("dashboard-active-tab");
    if (
      tabFromStorage &&
      validTabs.includes(tabFromStorage) &&
      tabFromStorage !== "logout"
    ) {
      return tabFromStorage;
    }

    return "interview";
  });
  const [isTabInitialized, setIsTabInitialized] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Функция для обновления URL
  const updateUrl = useCallback(
    (tab?: string, projectId?: string | null) => {
      if (typeof window === "undefined") return;
      const loc = window.location;
      const params = new URLSearchParams(loc.search);
      if (tab) params.set("tab", tab);
      if (projectId) params.set("projectId", projectId);
      else params.delete("projectId");
      const next = loc.pathname + "?" + params.toString();
      const current = loc.pathname + loc.search;
      if (next === current) {
        return;
      }
      try {
        // Используем push вместо replace для создания записи в истории браузера
        router.push(next, { scroll: false });
      } catch {
        // Fallback на pushState для создания истории
        window.history.pushState(null, "", next);
      }
    },
    [router],
  );

  // Helper: parse resume envelope from backend
  interface ResumeCore {
    id?: string;
    original_filename?: string;
    file_size?: number;
    mime_type?: string;
    uploaded_at?: string;
  }
  interface DirectResumeEnvelope {
    success?: boolean;
    resume?: ResumeCore;
  }
  interface NestedResumeEnvelope {
    success?: boolean;
    data?: { resume?: ResumeCore };
  }
  type AnyResumeEnvelope = DirectResumeEnvelope | NestedResumeEnvelope;
  const parseResumeEnvelope = useCallback((raw: unknown) => {
    if (!raw || typeof raw !== "object") return null;
    const obj = raw as AnyResumeEnvelope;
    let candidate: ResumeCore | undefined;
    if ("resume" in obj && obj.resume) {
      candidate = obj.resume;
    } else if (
      "data" in obj &&
      obj.data &&
      typeof obj.data === "object" &&
      "resume" in obj.data &&
      obj.data.resume
    ) {
      candidate = obj.data.resume;
    }
    if (!candidate) return null;
    return {
      id: candidate.id ?? "",
      original_filename: candidate.original_filename || "resume.pdf",
      file_size: candidate.file_size ?? 0,
      mime_type: candidate.mime_type || "application/pdf",
      uploaded_at: candidate.uploaded_at || new Date().toISOString(),
    };
  }, []);

  // Функция для изменения активной вкладки с сохранением в localStorage и URL
  const handleTabChange = useCallback(
    (tab: string) => {
      // Список допустимых вкладок (убрали change-password и link-email, теперь они доступны через кебаб меню)
      const validTabs = [
        "interview",
        "my-interviews",
        "past-interviews",
        "profile",
        "logout",
      ];

      // Проверяем, что вкладка валидна
      if (!validTabs.includes(tab)) {
        console.warn(`Попытка установить недопустимую вкладку: ${tab}`);
        return;
      }

      // Если это logout, показываем модальное окно вместо смены вкладки
      if (tab === "logout") {
        track("dash_logout_tab_clicked", {
          tab_name: "Выход",
          from_tab: activeTab,
          to_tab: "logout",
        });
        // Трекаем клик по кнопке logout (дополнительно к tab_clicked)
        track("dash_logout_clicked", {
          from_tab: activeTab,
        });
        setShowLogoutModal(true);
        return;
      }

      // Трекаем переключение вкладок
      if (tab === "interview") {
        track("dash_new_interview_tab_clicked", {
          tab_name: "Новое интервью",
          from_tab: activeTab,
          to_tab: "new_interview",
        });
      } else if (tab === "my-interviews") {
        track("dash_my_interviews_tab_clicked", {
          tab_name: "Мои интервью",
          from_tab: activeTab,
          to_tab: "my_interviews",
        });
      } else if (tab === "past-interviews") {
        track("dash_past_interviews_tab_clicked", {
          tab_name: "Прошедшие интервью",
          from_tab: activeTab,
          to_tab: "past_interviews",
        });
      } else if (tab === "profile") {
        track("dash_profile_tab_clicked", {
          tab_name: "Резюме",
          from_tab: activeTab,
          to_tab: "profile",
        });
      }

      setActiveTab(tab);

      // Очищаем selectedProjectId при смене вкладки (кроме my-interviews)
      if (tab !== "my-interviews" && selectedProjectId) {
        setSelectedProjectId(null);
      }

      // Сохраняем в localStorage
      if (typeof window !== "undefined") {
        localStorage.setItem("dashboard-active-tab", tab);
      }

      // Обновляем URL без перезагрузки страницы
      updateUrl(tab, tab === "my-interviews" ? selectedProjectId : null);
    },
    [activeTab, selectedProjectId, updateUrl, track],
  );

  const openProjectFromHistory = useCallback(
    (projectId: string) => {
      setSelectedProjectId(projectId);
      setActiveTab("my-interviews");
      if (typeof window !== "undefined") {
        localStorage.setItem("dashboard-active-tab", "my-interviews");
      }
      updateUrl("my-interviews", projectId);
    },
    [updateUrl],
  );

  // Обработчик выбора проекта с синхронизацией URL
  const handleProjectSelect = useCallback(
    (projectId: string | null) => {
      setSelectedProjectId(projectId);
      updateUrl("my-interviews", projectId);
    },
    [updateUrl],
  );

  // Обработчик возврата из детального просмотра проекта
  const handleProjectBack = useCallback(() => {
    setSelectedProjectId(null);
    updateUrl("my-interviews", null);
  }, [updateUrl]);

  // Инициализация вкладки только один раз при монтировании
  useEffect(() => {
    if (!isTabInitialized) {
      // Проверяем URL один раз при монтировании
      if (typeof window !== "undefined") {
        const urlParams = new URLSearchParams(window.location.search);
        const tabFromUrl = urlParams.get("tab");
        const projectIdFromUrl = urlParams.get("projectId");
        const validTabs = [
          "interview",
          "my-interviews",
          "past-interviews",
          "profile",
          "logout",
        ];

        if (
          tabFromUrl &&
          validTabs.includes(tabFromUrl) &&
          tabFromUrl !== "logout"
        ) {
          setActiveTab(tabFromUrl);
        }

        // Если есть projectId в URL и мы на вкладке my-interviews, устанавливаем его
        if (projectIdFromUrl) {
          setSelectedProjectId(projectIdFromUrl);
          // Также переключаемся на вкладку my-interviews если не задана другая
          if (!tabFromUrl) {
            setActiveTab("my-interviews");
          }
        }
      }
      setIsTabInitialized(true);
    }
  }, [isTabInitialized]);

  // Обработка навигации браузера (кнопка "Назад" / "Вперед")
  useEffect(() => {
    const handlePopState = () => {
      if (typeof window === "undefined") return;

      const urlParams = new URLSearchParams(window.location.search);
      const tabFromUrl = urlParams.get("tab");
      const projectIdFromUrl = urlParams.get("projectId");
      const validTabs = [
        "interview",
        "my-interviews",
        "past-interviews",
        "profile",
        "logout",
      ];

      // Синхронизируем состояние с URL
      if (
        tabFromUrl &&
        validTabs.includes(tabFromUrl) &&
        tabFromUrl !== "logout"
      ) {
        setActiveTab(tabFromUrl);

        // Сохраняем в localStorage
        localStorage.setItem("dashboard-active-tab", tabFromUrl);

        // Синхронизируем projectId если это my-interviews
        if (tabFromUrl === "my-interviews") {
          // Если есть projectId в URL - показываем проект, если нет - очищаем
          setSelectedProjectId(projectIdFromUrl || null);
        } else {
          // Для всех остальных табов очищаем projectId
          setSelectedProjectId(null);
        }
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Проверка авторизации при загрузке компонента
  useEffect(() => {
    const initializeDashboard = async () => {
      if (authLoading) {
        setIsLoading(true);
        return; // Еще загружается
      }

      if (!authAuthenticated) {
        setIsAuthenticated(false);
        setIsLoading(false);
        router.push("/login");
        return;
      }

      try {
        // Завершаем проверку авторизации и разблокируем токен
        setIsLoading(false);
        setIsAuthenticated(true);
        // Токен готов

        // Трекаем просмотр дашборда после успешной авторизации
        track("dash_dashboard_viewed", {
          page_path: "/dashboard",
          page_title: "Дашборд",
        });

        // Используем данные профиля из useAuth
        if (profile) {
          setUserProfile({
            name: profile.name || user?.name || "",
            email: profile.email || user?.email || "",
            experience: profile.experience || "",
            resume: null,
            resumeFilename: profile.resume_filename || null,
            resumeInfo: null,
            plan: profile.plan || "free",
            minutesRemaining: profile.features?.minutes_remaining ?? 0,
          });
        } else {
          setUserProfile({
            name: user?.name || "",
            email: user?.email || "",
            experience: "",
            resume: null,
            resumeFilename: null,
            resumeInfo: null,
            plan: "free",
            minutesRemaining: 0,
          });
        }
        setIsLoadingProfile(false);
      } catch (error) {
        console.error("Ошибка при инициализации дашборда:", error);
        setIsAuthenticated(false);
        setIsLoading(false);
        router.push("/login");
      }
    };

    initializeDashboard();
  }, [authLoading, authAuthenticated, user, profile, router, track]); // Добавили profile и track в зависимости

  // Автоматическая (однократная) загрузка информации о резюме при первом входе во вкладку profile
  const didLoadResumeRef = useRef(false);
  useEffect(() => {
    if (activeTab !== "profile" || !isAuthenticated) return;
    if (didLoadResumeRef.current) return;
    // Если уже есть хотя бы resumeInfo или имя файла — считаем что загрузка не нужна
    if (userProfile.resumeInfo || userProfile.resumeFilename) {
      didLoadResumeRef.current = true;
      return;
    }
    let aborted = false;
    didLoadResumeRef.current = true;
    (async () => {
      const startedAt = Date.now();
      setIsResumeStatusLoading(true);
      try {
        const resp = await secureFetch("/api/backend/files/resume", {
          method: "GET",
        });
        if (!resp.ok) {
          return;
        }
        const raw = (await resp.json()) as unknown;
        if (aborted) return;
        const resumePayload = parseResumeEnvelope(raw);
        if (!resumePayload) {
          return;
        }
        setUserProfile((prev) => ({
          ...prev,
          resumeFilename:
            resumePayload.original_filename || prev.resumeFilename,
          resumeInfo: {
            id: resumePayload.id ?? prev.resumeInfo?.id ?? "",
            original_filename:
              resumePayload.original_filename ||
              prev.resumeInfo?.original_filename ||
              "resume.pdf",
            file_size:
              resumePayload.file_size ?? prev.resumeInfo?.file_size ?? 0,
            mime_type:
              resumePayload.mime_type ??
              prev.resumeInfo?.mime_type ??
              "application/pdf",
            uploaded_at:
              resumePayload.uploaded_at ??
              prev.resumeInfo?.uploaded_at ??
              new Date().toISOString(),
          },
        }));
      } catch (e) {
        if (!aborted)
          console.error(
            "[Dashboard] Ошибка при загрузке информации о резюме:",
            e,
          );
      } finally {
        const elapsed = Date.now() - startedAt;
        const remainingDelay = 300 - elapsed;
        if (remainingDelay > 0) {
          await new Promise((resolve) => setTimeout(resolve, remainingDelay));
        }
        if (!aborted) {
          setIsResumeStatusLoading(false);
        }
      }
    })();
    return () => {
      aborted = true;
    };
  }, [activeTab, isAuthenticated, parseResumeEnvelope]);
  useEffect(() => {
    if (activeTab !== "profile" && isResumeStatusLoading) {
      setIsResumeStatusLoading(false);
    }
  }, [activeTab, isResumeStatusLoading]);

  // Отдельный useEffect для загрузки активных сессий после успешной авторизации
  useEffect(() => {
    if (isAuthenticated && !isLoadingProfile) {
      // Показываем лоадер только если нет данных
      if (allSessions.length === 0) {
        setIsLoadingSessions(true);
      }

      loadActiveSessions();
    }
  }, [
    isAuthenticated,
    isLoadingProfile,
    loadActiveSessions,
    allSessions.length,
  ]);

  // Обновляем объединенные сессии при изменении активных или завершенных
  useEffect(() => {
    setInterviewSessions(allSessions);
    setIsLoadingSessions(false); // Убираем лоадер когда данные готовы
  }, [allSessions]);

  // Функция для обновления сессий после действий пользователя

  const handleResumeUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Проверяем размер файла (максимум 10MB)
    if (file.size > 10 * 1024 * 1024) {
      setInfoModal({
        isOpen: true,
        message: "Размер файла не должен превышать 10MB",
        type: "error",
      });
      return;
    }

    // Проверяем тип файла
    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (!allowedTypes.includes(file.type)) {
      setInfoModal({
        isOpen: true,
        message: "Поддерживаются только файлы PDF, DOC и DOCX",
        type: "warning",
      });
      return;
    }

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await secureFetch("/api/backend/files/upload-resume", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Ошибка при загрузке файла");
      }

      const result = await response.json();

      // Трекаем успешную загрузку
      track("dash_resume_uploaded", {
        result: "success",
      });

      // После успешной загрузки сразу загружаем актуальную информацию о резюме
      try {
        const resumeResponse = await secureFetch("/api/backend/files/resume", {
          method: "GET",
        });

        if (resumeResponse.ok) {
          const resumeRaw = await resumeResponse.json();
          const parsed = parseResumeEnvelope(resumeRaw);
          if (parsed) {
            setUserProfile((prev) => ({
              ...prev,
              resumeFilename:
                parsed.original_filename || result.filename || null,
              resumeInfo: parsed,
            }));
          } else {
          }
        } else {
          // В качестве fallback используем данные из ответа загрузки
          setUserProfile((prev) => ({
            ...prev,
            resumeFilename: result.filename || null,
            resumeInfo: null,
          }));
        }
      } catch {
        // В качестве fallback используем данные из ответа загрузки
        setUserProfile((prev) => ({
          ...prev,
          resumeFilename: result.filename || null,
          resumeInfo: null,
        }));
      }

      // Очищаем input
      event.target.value = "";
    } catch (error) {
      console.error("Ошибка при загрузке резюме:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Неизвестная ошибка";

      // Трекаем ошибку загрузки
      track("dash_resume_upload_failed", {
        result: "error",
        error: errorMessage,
        error_type: error instanceof Error ? error.name : "UnknownError",
      });

      setInfoModal({
        isOpen: true,
        message: `Ошибка при загрузке резюме: ${errorMessage}`,
        type: "error",
      });
    }
  };

  const handleResumeDownload = async () => {
    try {
      // Сначала пытаемся основной метод с CSRF токеном
      let response = await secureFetch("/api/backend/files/resume/download", {
        method: "GET",
        csrfScope: "files.resume", // Добавляем CSRF scope для скачивания
      });

      // Если основной метод не сработал из-за ошибки кодировки, пробуем fallback
      if (!response.ok) {
        const errorData = await response.json();

        if (
          errorData.error &&
          (errorData.error.includes("latin-1") ||
            errorData.error.includes("codec") ||
            errorData.error.includes("кодировки"))
        ) {
          response = await secureFetch(
            "/api/backend/files/resume/download-fallback",
            {
              method: "GET",
              csrfScope: "files.resume", // Добавляем CSRF scope для fallback
            },
          );
        }

        if (!response.ok) {
          throw new Error(errorData.error || "Ошибка при скачивании файла");
        }
      }

      // Получаем blob из ответа
      const blob = await response.blob();

      // Создаем URL для скачивания
      const url = window.URL.createObjectURL(blob);

      // Получаем имя файла из заголовков или используем дефолтное
      const contentDisposition = response.headers.get("Content-Disposition");
      let filename = "resume.pdf";

      if (contentDisposition) {
        try {
          // Сначала пытаемся получить UTF-8 имя файла (RFC 5987)
          const utf8Match = contentDisposition.match(
            /filename\*=UTF-8''([^;]+)/,
          );
          if (utf8Match) {
            filename = decodeURIComponent(utf8Match[1]);
          } else {
            // Если UTF-8 нет, используем обычное имя файла
            const matches = contentDisposition.match(/filename="?([^"]+)"?/);
            if (matches) {
              filename = matches[1];
            }
          }
        } catch {
          // Fallback к имени из профиля или дефолтному
        }
      }

      // Fallback к имени файла из профиля, если не удалось получить из заголовков
      if (
        filename === "resume.pdf" &&
        userProfile.resumeInfo?.original_filename
      ) {
        filename = userProfile.resumeInfo.original_filename;
      }

      // Создаем и кликаем ссылку для скачивания
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();

      // Очищаем ресурсы
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      // Трекаем успешное скачивание
      track("dash_resume_download_completed", {
        result: "success",
      });
    } catch (error) {
      let errorMessage = "Неизвестная ошибка при скачивании резюме";

      if (error instanceof Error) {
        if (error.message.includes("Authorization")) {
          errorMessage =
            "Ошибка авторизации. Попробуйте войти в систему заново.";
        } else if (error.message.includes("Network")) {
          errorMessage = "Ошибка сети. Проверьте подключение к интернету.";
        } else if (error.message.includes("404")) {
          errorMessage = "Файл резюме не найден на сервере.";
        } else if (error.message.includes("500")) {
          errorMessage = "Ошибка сервера. Попробуйте позже.";
        } else if (
          error.message.includes("latin-1") ||
          error.message.includes("codec") ||
          error.message.includes("кодировки")
        ) {
          errorMessage =
            "Ошибка обработки имени файла на сервере. Обратитесь к администратору для исправления этой проблемы.";
        } else {
          errorMessage = error.message;
        }
      }

      // Трекаем ошибку скачивания
      track("dash_resume_download_failed", {
        result: "error",
        error: errorMessage,
        error_type: error instanceof Error ? error.name : "UnknownError",
      });

      setInfoModal({
        isOpen: true,
        message: `Не удалось скачать резюме: ${errorMessage}`,
        type: "error",
      });
    }
  };

  const handleResumeReplace = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Проверяем размер файла (максимум 10MB)
    if (file.size > 10 * 1024 * 1024) {
      setInfoModal({
        isOpen: true,
        message: "Размер файла не должен превышать 10MB",
        type: "error",
      });
      return;
    }

    // Проверяем тип файла
    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (!allowedTypes.includes(file.type)) {
      setInfoModal({
        isOpen: true,
        message: "Поддерживаются только файлы PDF, DOC и DOCX",
        type: "warning",
      });
      return;
    }

    try {
      console.log(
        "🔄 [DEBUG] Начало замены резюме, csrfScope: files.resume, forceRefreshCsrf: true",
      );

      const formData = new FormData();
      formData.append("file", file);

      const response = await secureFetch("/api/backend/files/resume", {
        method: "PUT",
        body: formData,
        csrfScope: "files.resume",
        forceRefreshCsrf: true, // 🔥 Получаем СВЕЖИЙ токен перед PUT
      });

      console.log("🔄 [DEBUG] Ответ сервера:", {
        ok: response.ok,
        status: response.status,
        statusText: response.statusText,
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error("🔄 [DEBUG] Ошибка от сервера:", errorData);
        throw new Error(
          errorData.error || errorData.detail || "Ошибка при замене файла",
        );
      }

      const result = await response.json();

      // Трекаем успешную замену
      track("dash_resume_replaced", {
        result: "success",
      });

      // Обновляем состояние с новым файлом
      setUserProfile((prev) => ({
        ...prev,
        resume: file,
        resumeFilename: file.name,
        resumeInfo: result.resumeInfo || null,
      }));

      setInfoModal({
        isOpen: true,
        message: "Резюме успешно заменено!",
        type: "success",
      });

      // Очищаем input
      event.target.value = "";
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Неизвестная ошибка";

      // Трекаем ошибку замены
      track("dash_resume_replace_failed", {
        result: "error",
        error: errorMessage,
        error_type: error instanceof Error ? error.name : "UnknownError",
      });

      setInfoModal({
        isOpen: true,
        message: `Ошибка при замене резюме: ${errorMessage}`,
        type: "error",
      });
    }
  };

  const handleResumeRemove = async () => {
    setConfirmModal({
      isOpen: true,
      title: "Удаление резюме",
      message: "Вы уверены, что хотите удалить резюме?",
      onConfirm: () => performResumeRemove(),
    });
  };

  const performResumeRemove = async () => {
    try {
      console.log(
        "🗑️ [DEBUG] Начало удаления резюме, csrfScope: files.resume, forceRefreshCsrf: true",
      );

      const response = await secureFetch("/api/backend/files/resume", {
        method: "DELETE",
        csrfScope: "files.resume",
        forceRefreshCsrf: true, // 🔥 Получаем СВЕЖИЙ токен перед DELETE
      });

      console.log("🗑️ [DEBUG] Ответ сервера:", {
        ok: response.ok,
        status: response.status,
        statusText: response.statusText,
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error("🗑️ [DEBUG] Ошибка от сервера:", errorData);
        throw new Error(
          errorData.error || errorData.detail || "Ошибка при удалении файла",
        );
      }

      // Трекаем успешное удаление
      track("dash_resume_deleted", {
        result: "success",
      });

      // Обновляем состояние - удаляем файл
      setUserProfile((prev) => ({
        ...prev,
        resume: null,
        resumeFilename: null,
        resumeInfo: null,
      }));

      setInfoModal({
        isOpen: true,
        message: "Резюме успешно удалено!",
        type: "success",
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Неизвестная ошибка";

      // Трекаем ошибку удаления
      track("dash_resume_delete_failed", {
        result: "error",
        error: errorMessage,
        error_type: error instanceof Error ? error.name : "UnknownError",
      });

      setInfoModal({
        isOpen: true,
        message: `Ошибка при удалении резюме: ${errorMessage}`,
        type: "error",
      });
    }
  };

  const handleProfileUpdate = useCallback((field: string, value: string) => {
    // Обновляем только локальное состояние
    // Отправка на бэкенд происходит только при нажатии "Сохранить профиль"
    setUserProfile((prev) => ({
      ...prev,
      [field]: value,
    }));
  }, []);

  // Обработка логаута
  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      console.log("🔐 Начинаем процедуру logout...");
      const { secureLogout } = await import("@/lib/secureAuth");
      await secureLogout();
      console.log("✅ secureLogout завершен, делаем редирект...");
      // Перенаправляем на страницу логина после успешного logout
      router.push("/login");
      console.log("✅ router.push выполнен");

      // Fallback: если Next.js router не сработал, используем нативный redirect
      setTimeout(() => {
        if (window.location.pathname.includes("/dashboard")) {
          console.log(
            "⚠️ Fallback: принудительный redirect через window.location",
          );
          window.location.href = "/login";
        }
      }, 1000);
    } catch (error) {
      console.error("❌ Logout error:", error);
      // В случае ошибки все равно перенаправляем
      console.log("⚠️ Делаем принудительный редирект после ошибки...");
      router.push("/login");
    } finally {
      setIsLoggingOut(false);
      setShowLogoutModal(false);
    }
  };

  const handleCancelLogout = () => {
    setShowLogoutModal(false);
  };

  // Обработчики модальных окон профиля
  const handleChangePassword = useCallback(() => {
    setIsChangePasswordModalOpen(true);
  }, []);

  // Временно отключена смена email
  // const handleChangeEmail = useCallback(() => {
  //   setIsChangeEmailModalOpen(true)
  // }, [])

  const handleDeleteAccount = useCallback(() => {
    setIsDeleteAccountModalOpen(true);
  }, []);

  // Проверяем наличие активных сессий для отображения индикатора
  const hasActiveSessions = interviewSessions.some(
    (session) => session.status === "active",
  );

  const menuItems: MenuItem[] = [
    {
      id: "interview",
      label: "Новое интервью",
      icon: "interview",
      active: true,
      hasIndicator: hasActiveSessions,
    },
    {
      id: "my-interviews",
      label: "Мои собеседования",
      icon: "briefcase",
    },
    {
      id: "past-interviews",
      label: "Прошлые интервью",
      icon: "history",
    },
    { id: "profile", label: "Резюме", icon: "file" },
    // Убрали change-password и link-email - теперь они доступны через кебаб меню в профиле
    { id: "logout", label: "Выход", icon: "logout" },
  ];

  const profileHandlers = {
    handleResumeUpload,
    handleResumeDownload,
    handleResumeReplace,
    handleResumeRemove,
    handleProfileUpdate,
  };

  const renderContent = () => {
    // Общее состояние загрузки сессий (история + активные)
    const isLoadingAllSessions = isLoadingHistory || isLoadingSessions;

    switch (activeTab) {
      case "interview":
        return <InterviewFormMUI />;
      case "my-interviews":
        if (selectedProjectId) {
          return (
            <ProjectDetailView
              projectId={selectedProjectId}
              onBack={handleProjectBack}
            />
          );
        }
        return <MyInterviewsContentMUI onProjectSelect={handleProjectSelect} />;
      case "past-interviews":
        return (
          <PastInterviewsContentMUI
            sessions={interviewSessions}
            isLoading={isLoadingAllSessions}
            error={sessionHistoryError}
            onLinkedProjectOpen={openProjectFromHistory}
            onHistoryRefresh={refreshHistory}
          />
        );
      case "profile":
        return (
          <ProfileContentMUI
            userProfile={userProfile}
            handlers={profileHandlers}
            isLoadingProfile={isLoadingProfile}
            isResumeStatusLoading={isResumeStatusLoading}
          />
        );
      // Убрали change-password и link-email кейсы - теперь они доступны через модальные окна
      default:
        return <MyInterviewsContentMUI />;
    }
  };

  // Показываем загрузку авторизации (блокирующую) только пока проверяем токен
  if (isLoading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[color:var(--color-brand-bg)]">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 mx-auto bg-[color:var(--color-brand-card)] border border-[color:var(--color-border-muted)] rounded-full flex items-center justify-center relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(250,54,0,0.2),transparent_55%)] blur-[18px]"></div>
            <img
              src="/images/ai-interview-copilot-icon-star.svg"
              alt="AI Interview Copilot"
              className="w-8 h-8 relative z-10"
            />
          </div>
          <p className="text-[color:var(--color-text-muted)] text-sm">
            {authLoading
              ? "Инициализация авторизации..."
              : "Проверяем авторизацию..."}
          </p>
        </div>
      </div>
    );
  }

  // Если пользователь не авторизован, не показываем контент (редирект происходит в useEffect)
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="custom-loader mx-auto mb-4"></div>
          <p className="text-slate-400">Перенаправляем на страницу входа...</p>
        </div>
      </div>
    );
  }

  // Показываем скелетную загрузку если профиль еще загружается
  // Теперь показываем DashboardLayoutMUI сразу с MUI7 компонентами

  return (
    <>
      <DashboardLayoutMUI
        activeTab={activeTab}
        onTabChange={handleTabChange}
        menuItems={menuItems}
        profileData={{
          name: userProfile.name || "",
          email: userProfile.email || "",
        }}
        planData={{
          planName: userProfile.plan?.toUpperCase() || "FREE",
          remainingMinutes: userProfile.minutesRemaining || 0,
        }}
        isLoadingProfile={isLoadingProfile}
        sidebarCollapsed={isSidebarCollapsed}
        onSidebarCollapseChange={setIsSidebarCollapsed}
        onChangePassword={handleChangePassword}
        onDeleteAccount={handleDeleteAccount}
      >
        {renderContent()}
      </DashboardLayoutMUI>

      <ConfirmDialog
        isOpen={showLogoutModal}
        onClose={handleCancelLogout}
        onConfirm={handleLogout}
        title="Выход из системы"
        message={
          <div className="space-y-3">
            <p className="text-sm text-[color:var(--color-text-secondary)]">
              {userProfile.name
                ? `Вы действительно хотите выйти из аккаунта ${userProfile.name}?`
                : "Вы действительно хотите выйти из системы?"}
            </p>
            <div className="rounded-lg border border-[color:var(--color-border-warning)] bg-[color:var(--color-surface-warning)] p-3 text-sm text-[color:var(--color-text-warning)]">
              Все несохраненные данные будут потеряны
            </div>
          </div>
        }
        confirmText="Выйти"
        cancelText="Отмена"
        tone="warning"
        isLoading={isLoggingOut}
      />

      {/* Модальное окно подтверждения */}
      <ConfirmDialog
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={() => {
          confirmModal.onConfirm();
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }}
        title={confirmModal.title}
        message={confirmModal.message}
        tone="error"
      />

      {/* Модальные окна профиля */}
      <ChangePasswordModal
        isOpen={isChangePasswordModalOpen}
        onClose={() => setIsChangePasswordModalOpen(false)}
      />

      <ChangeEmailModal
        isOpen={isChangeEmailModalOpen}
        onClose={() => setIsChangeEmailModalOpen(false)}
        userProfile={{
          name: userProfile.name || "",
          email: userProfile.email || "",
        }}
      />

      <DeleteAccountModal
        isOpen={isDeleteAccountModalOpen}
        onClose={() => setIsDeleteAccountModalOpen(false)}
      />

      {/* Информационное модальное окно */}
      <AlertDialog
        isOpen={infoModal.isOpen}
        onClose={() => setInfoModal((prev) => ({ ...prev, isOpen: false }))}
        title={infoModal.title}
        message={infoModal.message}
        tone={infoModal.type}
      />
    </>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[color:var(--color-brand-bg)]">
          <div className="text-center space-y-4">
            <div className="w-16 h-16 mx-auto bg-[color:var(--color-brand-card)] border border-[color:var(--color-border-muted)] rounded-full flex items-center justify-center relative overflow-hidden">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(250,54,0,0.2),transparent_55%)] blur-[18px]"></div>
              <img
                src="/images/ai-interview-copilot-icon-star.svg"
                alt="AI Interview Copilot"
                className="w-8 h-8 relative z-10"
              />
            </div>
            <p className="text-[color:var(--color-text-muted)] text-sm">
              Загрузка дашборда...
            </p>
          </div>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
