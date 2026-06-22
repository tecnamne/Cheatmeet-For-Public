import React, { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  Box,
  Stack,
  Typography,
  IconButton,
  ButtonBase,
  CircularProgress,
} from "@mui/material";
import {
  StickyNote2Outlined,
  Close,
  ErrorOutline,
  NotesOutlined,
} from "@mui/icons-material";
import { secureFetch } from "../../lib/secureFetch";

interface NoteItem {
  id: number;
  title: string;
  text: string;
  category: string;
  created_at: string;
}

interface NotesPopoverProps {
  sessionId: string;
  isOpen: boolean;
  onClose: () => void;
  buttonRef: React.RefObject<HTMLButtonElement | null>;
}

// Константы для размеров по умолчанию
const DEFAULT_WIDTH = 480;
const DEFAULT_HEIGHT = 520;
const MIN_WIDTH = 360;
const MIN_HEIGHT = 320;
const STORAGE_KEY = "notesPopoverSize";

const NotesPopover: React.FC<NotesPopoverProps> = ({
  sessionId,
  isOpen,
  onClose,
  buttonRef,
}) => {
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    placement: "bottom-right",
  });
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Загружаем сохранённые размеры из localStorage
  const [popoverSize, setPopoverSize] = useState(() => {
    if (typeof window === "undefined")
      return { width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT };

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          width: Math.max(MIN_WIDTH, parsed.width || DEFAULT_WIDTH),
          height: Math.max(MIN_HEIGHT, parsed.height || DEFAULT_HEIGHT),
        };
      }
    } catch (e) {
      console.warn("Failed to load saved popover size:", e);
    }

    return { width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT };
  });

  const selectedNote = useMemo(
    () => notes.find((note) => note.id === selectedNoteId) ?? null,
    [notes, selectedNoteId],
  );

  // Функция загрузки заметок
  const loadNotes = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      console.log("📝 [NotesPopover] Отправляем запрос на заметки:", {
        sessionId,
        url: `/api/backend/session/${sessionId}/notes`,
        method: "GET",
        csrfScope: "session.notes",
      });

      const response = await secureFetch(
        `/api/backend/session/${sessionId}/notes`,
        {
          method: "GET",
          csrfScope: "session.notes",
        },
      );

      console.log("📝 [NotesPopover] Получен ответ от сервера:", {
        status: response.status,
        statusText: response.statusText,
        ok: response.ok,
        headers: Object.fromEntries(response.headers.entries()),
      });

      if (!response.ok) {
        throw new Error("Не удалось загрузить заметки");
      }

      const data = await response.json();
      console.log("📝 [NotesPopover] Распарсенные данные от бэкенда:", {
        data,
        dataStructure: {
          hasData: !!data?.data,
          hasNotes: !!data?.data?.notes,
          hasDirectNotes: !!data?.notes,
        },
        notesCount: data?.data?.notes?.length ?? data?.notes?.length ?? 0,
        notes: data?.data?.notes ?? data?.notes,
      });

      // Бэкенд возвращает { success: true, data: { notes: [...] } }
      const receivedNotes: NoteItem[] = Array.isArray(data?.data?.notes)
        ? data.data.notes
        : Array.isArray(data?.notes)
          ? data.notes
          : [];
      setNotes(receivedNotes);

      console.log("📝 [NotesPopover] Установлены заметки в state:", {
        count: receivedNotes.length,
        noteIds: receivedNotes.map((n) => n.id),
        noteTitles: receivedNotes.map((n) => n.title),
      });

      if (receivedNotes.length === 0) {
        setSelectedNoteId(null);
        return;
      }

      // Если выбранная заметка пропала, переключаемся на первую
      setSelectedNoteId((currentId) => {
        const stillExists = receivedNotes.some((note) => note.id === currentId);
        return stillExists ? currentId : (receivedNotes[0]?.id ?? null);
      });
    } catch (error) {
      console.error("Ошибка загрузки заметок:", error);
      setError("Не удалось загрузить заметки");
      setNotes([]);
      setSelectedNoteId(null);
    } finally {
      setIsLoading(false);
    }
  }, [sessionId]);

  // Загрузка заметок
  useEffect(() => {
    if (isOpen && sessionId) {
      loadNotes();
    }
  }, [isOpen, sessionId, loadNotes]);

  // Позиционирование popover
  useEffect(() => {
    if (isOpen && buttonRef.current && popoverRef.current) {
      const button = buttonRef.current;
      const buttonRect = button.getBoundingClientRect();
      const viewport = {
        width: window.innerWidth,
        height: window.innerHeight,
      };

      let top = buttonRect.bottom + 8;
      let left = buttonRect.right - popoverSize.width; // Выравниваем по правому краю кнопки
      let placement = "bottom-right";

      // Проверяем, помещается ли popover снизу
      if (top + popoverSize.height > viewport.height) {
        top = buttonRect.top - popoverSize.height - 8;
        placement = "top-right";
      }

      // Проверяем, помещается ли popover справа
      if (left < 0) {
        left = buttonRect.left;
        placement = placement.includes("top") ? "top-left" : "bottom-left";
      }

      // Проверяем, не выходит ли за правый край
      if (left + popoverSize.width > viewport.width) {
        left = viewport.width - popoverSize.width - 16;
      }

      setPosition({ top, left, placement });
    }
  }, [isOpen, buttonRef, popoverSize]);

  // Обработчик клика вне popover
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        isOpen &&
        popoverRef.current &&
        buttonRef.current &&
        !popoverRef.current.contains(event.target as Node) &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    const handleEscapeKey = (event: KeyboardEvent) => {
      if (isOpen && event.key === "Escape") {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEscapeKey);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscapeKey);
    };
  }, [isOpen, onClose, buttonRef]);

  // Отслеживание изменения размера popover и сохранение в localStorage
  useEffect(() => {
    if (!popoverRef.current || !isOpen) return;

    const element = popoverRef.current;
    let rafId: number | null = null;
    let lastWidth = popoverSize.width;
    let lastHeight = popoverSize.height;

    const checkSize = () => {
      const computedStyle = window.getComputedStyle(element);
      const width = Math.max(
        MIN_WIDTH,
        Math.round(parseFloat(computedStyle.width)),
      );
      const height = Math.max(
        MIN_HEIGHT,
        Math.round(parseFloat(computedStyle.height)),
      );

      if (width !== lastWidth || height !== lastHeight) {
        lastWidth = width;
        lastHeight = height;

        const newSize = { width, height };
        setPopoverSize(newSize);

        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(newSize));
        } catch (e) {
          console.warn("Failed to save popover size:", e);
        }
      }

      rafId = requestAnimationFrame(checkSize);
    };

    rafId = requestAnimationFrame(checkSize);

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [isOpen, popoverSize.width, popoverSize.height]);

  if (!isOpen || !isMounted || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <Box
      ref={popoverRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby="interview-notes-title"
      style={{
        top: `${position.top}px`,
        left: `${position.left}px`,
        width: `${popoverSize.width}px`,
        height: `${popoverSize.height}px`,
        resize: "both",
        overflow: "hidden",
        minWidth: `${MIN_WIDTH}px`,
        minHeight: `${MIN_HEIGHT}px`,
        zIndex: 2147483647, // Максимально возможный z-index в CSS
      }}
      sx={{
        position: "fixed",
        display: "flex",
        flexDirection: "column",
        borderRadius: 2,
        border: "1px solid var(--color-border-strong)",
        background:
          "linear-gradient(135deg, var(--color-brand-card) 0%, rgba(var(--color-brand-bg-rgb) / 0.95) 100%)",
        boxShadow: "0 28px 60px var(--color-black-50)",
        backdropFilter: "blur(16px)",
        animation: "notesPopoverIn 180ms ease-out",
        "@keyframes notesPopoverIn": {
          "0%": {
            opacity: 0,
            transform: "translateY(8px) scale(0.98)",
          },
          "100%": {
            opacity: 1,
            transform: "translateY(0) scale(1)",
          },
        },
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          px: 2,
          py: 1.5,
          borderBottom: "1px solid var(--color-border-muted)",
          background:
            "linear-gradient(90deg, var(--color-surface-ghost) 0%, rgba(var(--color-brand-bg-rgb) / 0.2) 100%)",
        }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: 1.5,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "var(--color-surface-warning)",
              border: "1px solid var(--color-border-warning)",
              boxShadow: "0 10px 20px var(--color-black-30)",
            }}
          >
            <StickyNote2Outlined
              sx={{
                fontSize: 18,
                color: "var(--color-text-warning)",
              }}
            />
          </Box>
          <Box>
            <Typography
              id="interview-notes-title"
              variant="subtitle1"
              sx={{
                fontWeight: 600,
                color: "var(--color-text-secondary)",
                lineHeight: 1.2,
              }}
            >
              Заметки
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: "var(--color-text-muted)" }}
            >
              Быстрый доступ к ключевым подсказкам
            </Typography>
          </Box>
        </Stack>
        <Stack direction="row" spacing={1} alignItems="center">
          <IconButton
            onClick={onClose}
            aria-label="Закрыть заметки"
            sx={{
              width: 36,
              height: 36,
              borderRadius: 1.5,
              color: "var(--color-text-muted)",
              backgroundColor: "var(--color-muted-bg-10)",
              border: "1px solid var(--color-border-muted)",
              transition: "all 0.2s ease",
              "&:hover": {
                color: "var(--color-text-secondary)",
                backgroundColor: "var(--color-muted-bg-15)",
              },
            }}
          >
            <Close sx={{ fontSize: 18 }} />
          </IconButton>
        </Stack>
      </Box>

      <Stack sx={{ p: 2, gap: 2, flex: 1, overflow: "hidden" }}>
        {isLoading ? (
          <Stack
            alignItems="center"
            justifyContent="center"
            spacing={1.5}
            sx={{ flex: 1, textAlign: "center" }}
          >
            <CircularProgress
              size={22}
              sx={{ color: "var(--color-brand-primary)" }}
            />
            <Typography
              variant="body2"
              sx={{ color: "var(--color-text-muted)" }}
            >
              Загружаем заметки...
            </Typography>
          </Stack>
        ) : error ? (
          <Stack
            alignItems="center"
            justifyContent="center"
            spacing={1}
            sx={{ flex: 1, textAlign: "center" }}
          >
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "var(--color-surface-error)",
                border: "1px solid var(--color-border-error)",
              }}
            >
              <ErrorOutline
                sx={{ color: "var(--color-text-error)", fontSize: 22 }}
              />
            </Box>
            <Typography
              variant="body2"
              sx={{ color: "var(--color-text-error)" }}
            >
              {error}
            </Typography>
          </Stack>
        ) : notes.length === 0 ? (
          <Stack
            alignItems="center"
            justifyContent="center"
            spacing={1}
            sx={{ flex: 1, textAlign: "center" }}
          >
            <Box
              sx={{
                width: 52,
                height: 52,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "var(--color-surface-ghost)",
                border: "1px solid var(--color-border-muted)",
              }}
            >
              <NotesOutlined
                sx={{ color: "var(--color-text-muted)", fontSize: 26 }}
              />
            </Box>
            <Typography
              variant="body2"
              sx={{ color: "var(--color-text-muted)" }}
            >
              Заметок пока нет
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: "var(--color-text-subtle)" }}
            >
              Как только появятся, они будут здесь
            </Typography>
          </Stack>
        ) : (
          <>
            <Box
              role="tablist"
              aria-label="Список заметок"
              sx={{
                display: "flex",
                gap: 1,
                overflowX: "auto",
                pb: 0.5,
                scrollbarWidth: "thin",
                scrollbarColor: "var(--color-muted-bg-40) transparent",
                "&::-webkit-scrollbar": {
                  height: 6,
                },
                "&::-webkit-scrollbar-track": {
                  backgroundColor: "transparent",
                },
                "&::-webkit-scrollbar-thumb": {
                  backgroundColor: "var(--color-muted-bg-40)",
                  borderRadius: 999,
                },
              }}
            >
              {notes.map((note) => {
                const isSelected = note.id === selectedNoteId;
                const noteTitle = note.title?.trim() || "Без названия";
                const truncatedTitle =
                  noteTitle.length > 16
                    ? `${noteTitle.slice(0, 16)}...`
                    : noteTitle;

                return (
                  <ButtonBase
                    key={note.id}
                    type="button"
                    onClick={() => setSelectedNoteId(note.id)}
                    role="tab"
                    aria-selected={isSelected}
                    aria-pressed={isSelected}
                    aria-controls={
                      isSelected ? `note-panel-${note.id}` : undefined
                    }
                    id={`note-tab-${note.id}`}
                    tabIndex={isSelected ? 0 : -1}
                    title={noteTitle}
                    sx={{
                      px: 1.6,
                      py: 1,
                      borderRadius: 1.5,
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: isSelected
                        ? "var(--color-text-secondary)"
                        : "var(--color-text-muted)",
                      border: isSelected
                        ? "1px solid var(--color-primary-80)"
                        : "1px solid var(--color-border-muted)",
                      backgroundColor: isSelected
                        ? "var(--color-primary-15)"
                        : "var(--color-surface-ghost)",
                      boxShadow: isSelected
                        ? "0 8px 20px var(--color-shadow-primary-soft)"
                        : "none",
                      transition: "all 0.2s ease",
                      whiteSpace: "nowrap",
                      "&:hover": {
                        color: "var(--color-text-secondary)",
                        backgroundColor: isSelected
                          ? "var(--color-primary-25)"
                          : "var(--color-surface-ghost-strong)",
                        borderColor: "var(--color-primary-80)",
                      },
                      "&:focus-visible": {
                        outline: "2px solid var(--color-primary-80)",
                        outlineOffset: 2,
                      },
                    }}
                  >
                    {truncatedTitle}
                  </ButtonBase>
                );
              })}
            </Box>
            <Box
              role="tabpanel"
              id={`note-panel-${selectedNote?.id ?? "empty"}`}
              aria-labelledby={
                selectedNote ? `note-tab-${selectedNote.id}` : undefined
              }
              sx={{
                flex: 1,
                overflowY: "auto",
                borderRadius: 2,
                border: "1px solid var(--color-border-muted)",
                background:
                  "linear-gradient(180deg, rgba(var(--color-brand-input-rgb) / 0.9) 0%, rgba(var(--color-brand-bg-rgb) / 0.9) 100%)",
                p: 2,
                scrollbarWidth: "thin",
                scrollbarColor: "var(--color-muted-bg-40) transparent",
                "&::-webkit-scrollbar": {
                  width: 6,
                },
                "&::-webkit-scrollbar-track": {
                  backgroundColor: "transparent",
                },
                "&::-webkit-scrollbar-thumb": {
                  backgroundColor: "var(--color-muted-bg-40)",
                  borderRadius: 999,
                },
              }}
            >
              <Typography
                variant="body2"
                sx={{
                  color: "var(--color-text-muted)",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                }}
              >
                {selectedNote?.text || "Выберите заметку, чтобы увидеть текст"}
              </Typography>
            </Box>
          </>
        )}
      </Stack>

      <Box
        sx={{
          position: "absolute",
          width: 12,
          height: 12,
          right: 16,
          backgroundColor: "var(--color-brand-card)",
          transform: "rotate(45deg)",
          border: "1px solid var(--color-border-strong)",
          ...(position.placement.includes("top")
            ? {
                bottom: -6,
                borderTop: "none",
                borderLeft: "none",
              }
            : {
                top: -6,
                borderBottom: "none",
                borderRight: "none",
              }),
        }}
      />
    </Box>,
    document.body,
  );
};

export default NotesPopover;
