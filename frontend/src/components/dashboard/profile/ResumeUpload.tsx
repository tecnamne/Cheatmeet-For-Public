import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Typography,
  Button,
  Stack,
  CircularProgress,
  Tooltip,
  Skeleton,
  Link as MuiLink,
} from "@mui/material";
import {
  DescriptionOutlined,
  DownloadOutlined,
  UploadOutlined,
  DeleteOutline,
  CalendarToday,
  StorageOutlined,
} from "@mui/icons-material";
import { AlertDialog, ConfirmDialog } from "@/components/modals";
import type { ResumeInfo } from "../types/profile";
import { fileUploadSchema } from "@/lib/validations/auth";
import { useAnalytics } from "@/hooks/useAnalytics";
import { useAuth } from "@/hooks/useAuth";

interface ResumeUploadProps {
  resume: File | null;
  resumeFilename?: string | null; // Имя файла с бэкенда
  resumeInfo?: ResumeInfo | null; // Информация о резюме с бэкенда
  isCheckingResume?: boolean;
  onUpload: (event: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  onRemove: () => void;
  onDownload?: () => void;
  onReplace?: (event: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
}

const ResumeUpload: React.FC<ResumeUploadProps> = ({
  resume,
  resumeFilename,
  resumeInfo,
  isCheckingResume = false,
  onUpload,
  onRemove,
  onDownload,
  onReplace,
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isConsentOpen, setIsConsentOpen] = useState(false);
  const [hasAcceptedConsent, setHasAcceptedConsent] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [infoModal, setInfoModal] = useState<{
    isOpen: boolean;
    message: string;
    type: "error" | "warning";
  }>({
    isOpen: false,
    message: "",
    type: "error",
  });

  // Аналитика
  const { track } = useAnalytics();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const consentStorageKey = useMemo(() => {
    const userKey = user?.id ? `user:${user.id}` : "user:unknown";
    return `ai-interview-copilot.resume-upload-consent.v1:${userKey}`;
  }, [user?.id]);

  // Функция для валидации файла с Zod
  const validateFile = (file: File): string | null => {
    try {
      fileUploadSchema.parse({ file, description: "" });
      return null;
    } catch (error) {
      if (error instanceof Error) {
        return error.message;
      }
      return "Ошибка валидации файла";
    }
  };

  // Функция для загрузки файла
  const handleFileUpload = async (file: File) => {
    const validationError = validateFile(file);
    if (validationError) {
      setInfoModal({
        isOpen: true,
        message: validationError,
        type: "error",
      });
      return;
    }

    // Трекаем клик по кнопке загрузки
    track("dash_resume_upload_clicked", {
      button_id: "resume_upload",
    });

    setIsUploading(true);
    try {
      // Создаем фейковый event для совместимости с существующим API
      const fakeEvent = {
        target: {
          files: [file],
          value: "",
        },
      } as unknown as React.ChangeEvent<HTMLInputElement>;

      await onUpload(fakeEvent);
    } finally {
      setIsUploading(false);
    }
  };

  // Обработчик клика по кнопке скачивания
  const handleDownloadClick = () => {
    track("dash_resume_download_clicked", {
      button_id: "resume_download",
    });
    if (onDownload) {
      onDownload();
    }
  };

  // Обработчик клика по кнопке замены
  const handleReplaceClick = () => {
    track("dash_resume_replace_clicked", {
      button_id: "resume_replace",
    });
  };

  // Обработчик клика по кнопке удаления
  const handleDeleteClick = () => {
    track("dash_resume_delete_clicked", {
      button_id: "resume_delete",
    });
    onRemove();
  };

  // Обработчики drag & drop
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Проверяем, что мы действительно покинули контейнер
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;

    const file = files[0];
    if (!hasAcceptedConsent) {
      setPendingFile(file);
      setIsConsentOpen(true);
      return;
    }
    await handleFileUpload(file);
  };

  // Функция для получения иконки и цвета по MIME типу
  const getFileIconAndColor = (mimeType: string) => {
    switch (mimeType) {
      case "application/pdf":
        return {
          icon: (
            <svg
              className="w-8 h-8"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M7 3C5.89543 3 5 3.89543 5 5V19C5 20.1046 5.89543 21 7 21H17C18.1046 21 19 20.1046 19 19V9L13 3H7Z"
                fill="#DC2626"
                stroke="#DC2626"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M13 3V9H19"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M9 13H11M9 17H15M9 9H10"
                stroke="white"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          ),
          bgColor: "bg-white",
          textColor: "text-red-600",
          label: "PDF",
        };
      case "application/msword":
      case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        return {
          icon: (
            <svg
              className="w-8 h-8"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M7 3C5.89543 3 5 3.89543 5 5V19C5 20.1046 5.89543 21 7 21H17C18.1046 21 19 20.1046 19 19V9L13 3H7Z"
                fill="#2563EB"
                stroke="#2563EB"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M13 3V9H19"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M8 13L9 17L10.5 13L12 17L13 13"
                stroke="white"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ),
          bgColor: "bg-white",
          textColor: "text-blue-600",
          label: "DOC",
        };
      default:
        return {
          icon: (
            <svg
              className="w-8 h-8"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M7 3C5.89543 3 5 3.89543 5 5V19C5 20.1046 5.89543 21 7 21H17C18.1046 21 19 20.1046 19 19V9L13 3H7Z"
                fill="#6B7280"
                stroke="#6B7280"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M13 3V9H19"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ),
          bgColor: "bg-white",
          textColor: "text-gray-600",
          label: "DOC",
        };
    }
  };

  // Функция для форматирования размера файла
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  // Показываем либо локальный файл, либо файл с бэкенда
  const hasFile = resume || resumeFilename || resumeInfo;
  const displayName =
    resume?.name || resumeInfo?.original_filename || resumeFilename || "";
  const fileSize = resume?.size || resumeInfo?.file_size;
  const mimeType = resume?.type || resumeInfo?.mime_type || "application/pdf";

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    if (!event.target.files?.[0]) return;
    const file = event.target.files[0];
    if (!hasAcceptedConsent) {
      setPendingFile(file);
      setIsConsentOpen(true);
      event.target.value = "";
      return;
    }
    await handleFileUpload(file);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = localStorage.getItem(consentStorageKey);
    if (stored === "1") {
      setHasAcceptedConsent(true);
      return;
    }
    if (hasFile) {
      localStorage.setItem(consentStorageKey, "1");
      setHasAcceptedConsent(true);
    }
  }, [consentStorageKey, hasFile]);

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const handleChooseFileClick = () => {
    if (hasAcceptedConsent) {
      openFilePicker();
      return;
    }
    setPendingFile(null);
    setIsConsentOpen(true);
  };

  const handleConsentClose = () => {
    setIsConsentOpen(false);
    setPendingFile(null);
  };

  const handleConsentConfirm = () => {
    if (typeof window !== "undefined") {
      localStorage.setItem(consentStorageKey, "1");
    }
    setHasAcceptedConsent(true);
    setIsConsentOpen(false);
    if (pendingFile) {
      const fileToUpload = pendingFile;
      setPendingFile(null);
      void handleFileUpload(fileToUpload);
      return;
    }
    setPendingFile(null);
    openFilePicker();
  };

  if (isCheckingResume) {
    return (
      <Box
        data-testid="resume-status-skeleton"
        role="status"
        aria-live="polite"
        aria-busy="true"
        aria-label="Загружаем резюме"
        sx={{
          backgroundColor: "var(--color-brand-card)",
          borderRadius: 2,
          p: 3,
        }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3 }}>
          <Skeleton
            variant="rounded"
            width={40}
            height={40}
            sx={{ bgcolor: "var(--color-surface-ghost)" }}
          />
          <Box sx={{ flex: 1 }}>
            <Skeleton
              variant="text"
              width={120}
              height={28}
              sx={{ bgcolor: "var(--color-surface-ghost)" }}
            />
            <Skeleton
              variant="text"
              width={260}
              height={20}
              sx={{ bgcolor: "var(--color-surface-ghost)" }}
            />
          </Box>
        </Stack>

        <Box
          sx={{
            border: "2px dashed",
            borderColor: "var(--color-border-muted)",
            borderRadius: 2,
            p: 4,
          }}
        >
          <Stack spacing={2} alignItems="center">
            <Skeleton
              variant="rounded"
              width={56}
              height={56}
              sx={{ bgcolor: "var(--color-surface-ghost)" }}
            />
            <Skeleton
              variant="text"
              width={220}
              height={20}
              sx={{ bgcolor: "var(--color-surface-ghost)" }}
            />
            <Skeleton
              variant="text"
              width={160}
              height={18}
              sx={{ bgcolor: "var(--color-surface-ghost)" }}
            />
          </Stack>
        </Box>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        backgroundColor: "var(--color-brand-card)",
        borderRadius: 2,
        p: 3,
      }}
    >
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3 }}>
        <Box
          sx={{
            width: 40,
            height: 40,
            backgroundColor: "var(--color-brand-primary)",
            borderRadius: 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "white",
          }}
        >
          <DescriptionOutlined sx={{ fontSize: 24 }} />
        </Box>
        <Box>
          <Typography
            variant="h6"
            sx={{
              color: "var(--color-brand-primary)",
              fontSize: "1.125rem",
              fontWeight: 600,
            }}
          >
            Резюме
          </Typography>
          <Typography
            variant="body2"
            sx={{
              color: "rgba(148, 163, 184, 1)",
              fontSize: "0.875rem",
            }}
          >
            Загрузите ваше резюме для персонализированной помощи
          </Typography>
        </Box>
      </Stack>

      <Box>
        <Box
          sx={{
            border: "2px dashed",
            borderColor: isDragOver
              ? "var(--color-brand-primary)"
              : "rgba(148, 163, 184, 0.3)",
            borderRadius: 2,
            p: 4,
            textAlign: "center",
            transition: "all 0.2s",
            backgroundColor: isDragOver
              ? "rgba(250, 54, 0, 0.05)"
              : "transparent",
            "&:hover": {
              borderColor: isDragOver
                ? "var(--color-brand-primary)"
                : "rgba(148, 163, 184, 0.5)",
            },
          }}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          {isUploading ? (
            <Stack spacing={2} alignItems="center">
              <CircularProgress
                size={48}
                sx={{ color: "var(--color-brand-primary)" }}
              />
              <Typography
                sx={{ color: "var(--color-brand-primary)", fontWeight: 500 }}
              >
                Загрузка файла...
              </Typography>
              <Typography
                variant="body2"
                sx={{ color: "rgba(148, 163, 184, 0.8)", fontSize: "0.875rem" }}
              >
                Пожалуйста, подождите
              </Typography>
            </Stack>
          ) : hasFile ? (
            <Stack spacing={3}>
              {/* Информация о файле */}
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 2,
                  p: 2,
                  backgroundColor: "var(--color-brand-input)",
                  borderRadius: 2,
                }}
              >
                {/* Иконка файла */}
                <Box
                  sx={{
                    width: 64,
                    height: 64,
                    backgroundColor:
                      mimeType === "application/pdf" ? "#DC2626" : "#2563EB",
                    borderRadius: 2,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <DescriptionOutlined sx={{ fontSize: 32, color: "white" }} />
                </Box>

                {/* Информация о файле */}
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    sx={{ mb: 0.5 }}
                  >
                    <Typography
                      sx={{
                        color: "white",
                        fontWeight: 500,
                        fontSize: "1.125rem",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {displayName}
                    </Typography>
                    <Typography
                      sx={{
                        px: 1,
                        py: 0.5,
                        fontSize: "0.75rem",
                        fontWeight: 500,
                        borderRadius: 1,
                        backgroundColor:
                          mimeType === "application/pdf"
                            ? "#DC2626"
                            : "#2563EB",
                        color: "white",
                      }}
                    >
                      {getFileIconAndColor(mimeType).label}
                    </Typography>
                  </Stack>
                  <Stack
                    direction="row"
                    spacing={2}
                    sx={{
                      fontSize: "0.875rem",
                      color: "rgba(148, 163, 184, 0.8)",
                    }}
                  >
                    {fileSize && (
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <StorageOutlined sx={{ fontSize: 16 }} />
                        <span>{formatFileSize(fileSize)}</span>
                      </Stack>
                    )}
                    {resumeInfo?.uploaded_at && (
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <CalendarToday sx={{ fontSize: 16 }} />
                        <span>
                          {new Date(resumeInfo.uploaded_at).toLocaleDateString(
                            "ru-RU",
                          )}
                        </span>
                      </Stack>
                    )}
                  </Stack>
                </Box>
              </Box>

              {/* Кнопки действий */}
              <Stack direction="row" spacing={1.5} justifyContent="center">
                {onDownload && (
                  <Tooltip title="Скачать резюме">
                    <Button
                      onClick={handleDownloadClick}
                      startIcon={<DownloadOutlined sx={{ fontSize: 16 }} />}
                      sx={{
                        px: 2,
                        py: 1.25,
                        backgroundColor: "var(--color-brand-input)",
                        border: "1px solid rgba(148, 163, 184, 0.3)",
                        color: "rgba(148, 163, 184, 0.9)",
                        fontSize: "0.875rem",
                        fontWeight: 500,
                        textTransform: "none",
                        borderRadius: 2,
                        "&:hover": {
                          backgroundColor: "rgba(71, 85, 105, 1)",
                          borderColor: "rgba(148, 163, 184, 0.5)",
                          color: "white",
                        },
                      }}
                    >
                      Скачать
                    </Button>
                  </Tooltip>
                )}

                {onReplace && (
                  <Tooltip title="Заменить резюме">
                    <Button
                      component="label"
                      onClick={handleReplaceClick}
                      startIcon={<UploadOutlined sx={{ fontSize: 16 }} />}
                      sx={{
                        px: 2,
                        py: 1.25,
                        backgroundColor: "var(--color-brand-input)",
                        border: "1px solid rgba(148, 163, 184, 0.3)",
                        color: "rgba(148, 163, 184, 0.9)",
                        fontSize: "0.875rem",
                        fontWeight: 500,
                        textTransform: "none",
                        borderRadius: 2,
                        "&:hover": {
                          backgroundColor: "rgba(71, 85, 105, 1)",
                          borderColor: "rgba(148, 163, 184, 0.5)",
                          color: "white",
                        },
                      }}
                    >
                      Заменить
                      <input
                        type="file"
                        hidden
                        accept=".pdf,.doc,.docx"
                        onChange={onReplace}
                      />
                    </Button>
                  </Tooltip>
                )}

                <Tooltip title="Удалить резюме">
                  <Button
                    onClick={handleDeleteClick}
                    startIcon={<DeleteOutline sx={{ fontSize: 16 }} />}
                    sx={{
                      px: 2,
                      py: 1.25,
                      backgroundColor: "var(--color-brand-input)",
                      border: "1px solid rgba(148, 163, 184, 0.3)",
                      color: "rgba(248, 113, 113, 1)",
                      fontSize: "0.875rem",
                      fontWeight: 500,
                      textTransform: "none",
                      borderRadius: 2,
                      "&:hover": {
                        backgroundColor: "rgba(127, 29, 29, 1)",
                        borderColor: "rgba(220, 38, 38, 0.5)",
                        color: "white",
                      },
                    }}
                  >
                    Удалить
                  </Button>
                </Tooltip>
              </Stack>
            </Stack>
          ) : (
            <Stack spacing={2} alignItems="center">
              <Box
                sx={{
                  width: 64,
                  height: 64,
                  mx: "auto",
                  borderRadius: 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "all 0.2s",
                  backgroundColor: isDragOver
                    ? "rgba(250, 54, 0, 0.2)"
                    : "var(--color-brand-input)",
                }}
              >
                <UploadOutlined
                  sx={{
                    fontSize: 32,
                    color: isDragOver
                      ? "var(--color-brand-primary)"
                      : "rgba(148, 163, 184, 0.8)",
                    transition: "color 0.2s",
                  }}
                />
              </Box>
              <Stack spacing={1}>
                <Typography
                  sx={{
                    fontWeight: 500,
                    transition: "color 0.2s",
                    color: isDragOver ? "var(--color-brand-primary)" : "white",
                  }}
                >
                  {isDragOver
                    ? "Отпустите файл для загрузки"
                    : "Загрузите ваше резюме"}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    fontSize: "0.875rem",
                    transition: "color 0.2s",
                    color: isDragOver
                      ? "var(--color-brand-primary)"
                      : "rgba(148, 163, 184, 0.8)",
                  }}
                >
                  {isDragOver
                    ? "Файл будет загружен автоматически"
                    : "Перетащите файл сюда или нажмите кнопку ниже"}
                </Typography>
              </Stack>
              <Button
                onClick={handleChooseFileClick}
                startIcon={<UploadOutlined sx={{ fontSize: 16 }} />}
                sx={{
                  px: 3,
                  py: 1.5,
                  backgroundColor: "var(--color-brand-primary)",
                  color: "white",
                  fontWeight: 500,
                  textTransform: "none",
                  borderRadius: 2,
                  "&:hover": {
                    backgroundColor: "var(--color-primary-90)",
                  },
                }}
              >
                Выберите файл
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                hidden
                accept=".pdf,.doc,.docx"
                onChange={handleFileChange}
              />
              <Typography
                variant="caption"
                sx={{ fontSize: "0.75rem", color: "rgba(148, 163, 184, 0.6)" }}
              >
                Поддерживаются форматы: PDF, DOC, DOCX • Максимум 10MB
              </Typography>
            </Stack>
          )}
        </Box>
      </Box>

      {/* Информационное модальное окно */}
      <AlertDialog
        isOpen={infoModal.isOpen}
        onClose={() =>
          setInfoModal({ isOpen: false, message: "", type: "error" })
        }
        message={infoModal.message}
        tone={infoModal.type}
      />

      <ConfirmDialog
        isOpen={isConsentOpen}
        onClose={handleConsentClose}
        onConfirm={handleConsentConfirm}
        title="Пользовательское соглашение AI Interview Copilot по работе с файлами"
        confirmText="Продолжить"
        cancelText="Отмена"
        tone="info"
        message={
          <Stack spacing={2}>
            <Typography
              sx={{
                color: "var(--color-text-secondary)",
                fontSize: "0.95rem",
                lineHeight: 1.6,
              }}
            >
              Напоминаем: загружая резюме в AI Interview Copilot, вы имеете право
              передавать этот файл и несёте ответственность за его содержание.
            </Typography>
            <Box
              component="ul"
              sx={{
                pl: 2.5,
                m: 0,
                color: "var(--color-text-muted)",
                display: "grid",
                gap: 1,
              }}
            >
              <Box component="li">
                В файле нет персональных данных третьих лиц без их согласия.
              </Box>
              <Box component="li">
                В файле отсутствуют конфиденциальные сведения, которые вы не
                вправе раскрывать.
              </Box>
              <Box component="li">
                AI Interview Copilot использует резюме только для персонализации подсказок
                и подготовки к интервью.
              </Box>
            </Box>
            <Typography
              component="span"
              sx={{
                color: "var(--color-text-secondary)",
                fontSize: "0.9rem",
              }}
            >
              Напоминание: условия использования описаны в{" "}
              <MuiLink
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                underline="always"
                sx={{ color: "var(--color-brand-primary)" }}
              >
                пользовательском соглашении
              </MuiLink>{" "}
              AI Interview Copilot.
            </Typography>
          </Stack>
        }
      />
    </Box>
  );
};

export default ResumeUpload;
