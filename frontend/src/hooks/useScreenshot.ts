/**
 * Hook для создания скриншотов экрана
 * Использует существующий медиапоток от getDisplayMedia()
 */

import { useState, useCallback } from "react";

interface SelectionArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface UseScreenshotReturn {
  takeScreenshot: (
    mediaStream?: MediaStream,
    area?: SelectionArea,
  ) => Promise<string | null>;
  isCapturing: boolean;
  error: string | null;
}

export function useScreenshot(): UseScreenshotReturn {
  const [isCapturing, setIsCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const takeScreenshot = useCallback(
    async (
      mediaStream?: MediaStream,
      area?: SelectionArea,
    ): Promise<string | null> => {
      if (isCapturing) return null;

      if (!mediaStream) {
        setError("Медиапоток не предоставлен. Сначала начните запись.");
        return null;
      }

      setIsCapturing(true);
      setError(null);

      try {
        // Используем существующий поток
        const videoTrack = mediaStream.getVideoTracks()[0];

        if (!videoTrack) {
          throw new Error("В медиапотоке отсутствует видеотрек");
        }

        // Создаем временный элемент video
        const video = document.createElement("video");
        video.srcObject = mediaStream;
        video.style.display = "none";
        document.body.appendChild(video);

        // Ждем загрузки метаданных
        await new Promise<void>((resolve, reject) => {
          video.onloadedmetadata = () => resolve();
          video.onerror = () => reject(new Error("Ошибка загрузки видео"));

          // Таймаут на случай зависания
          setTimeout(() => reject(new Error("Таймаут загрузки видео")), 5000);
        });

        // Воспроизводим видео
        await video.play();

        // Определяем размеры для canvas
        const sourceWidth = area ? area.width : video.videoWidth;
        const sourceHeight = area ? area.height : video.videoHeight;
        const sourceX = area ? area.x : 0;
        const sourceY = area ? area.y : 0;

        // Создаем canvas для захвата кадра
        const canvas = document.createElement("canvas");
        canvas.width = sourceWidth;
        canvas.height = sourceHeight;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          throw new Error("Не удалось создать контекст canvas");
        }

        // Рисуем кадр (обрезанный или полный)
        if (area) {
          // Обрезанный скриншот
          ctx.drawImage(
            video,
            sourceX,
            sourceY,
            sourceWidth,
            sourceHeight, // Источник
            0,
            0,
            sourceWidth,
            sourceHeight, // Назначение
          );
        } else {
          // Полный скриншот
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        }

        // Получаем base64 данные
        const dataURL = canvas.toDataURL("image/png", 1.0);
        const base64Data = dataURL.split(",")[1]; // Убираем префикс data:image/png;base64,

        // Очистка DOM
        document.body.removeChild(video);

        return base64Data;
      } catch (error) {
        console.error("❌ Ошибка при создании скриншота:", error);
        setError(error instanceof Error ? error.message : "Неизвестная ошибка");
        return null;
      } finally {
        setIsCapturing(false);
      }
    },
    [isCapturing],
  );

  return {
    takeScreenshot,
    isCapturing,
    error,
  };
}
