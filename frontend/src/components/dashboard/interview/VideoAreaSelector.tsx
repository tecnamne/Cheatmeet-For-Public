/**
 * Компонент для выделения области на видео для создания скриншота
 */
"use client";

import React, { useState, useCallback } from "react";

interface SelectionArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface VideoAreaSelectorProps {
  videoElement: HTMLVideoElement | null;
  containerRef: React.RefObject<HTMLDivElement | null>;
  isActive: boolean;
  onAreaSelected: (area: SelectionArea) => void;
  onCancel: () => void;
}

export const VideoAreaSelector: React.FC<VideoAreaSelectorProps> = ({
  videoElement,
  containerRef,
  isActive,
  onAreaSelected,
  onCancel,
}) => {
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(
    null,
  );
  const [currentSelection, setCurrentSelection] =
    useState<SelectionArea | null>(null);

  // Вычисляем коэффициенты масштабирования между отображаемым видео и реальным
  const getVideoScale = useCallback(() => {
    if (!videoElement || !containerRef.current) {
      return {
        scaleX: 1,
        scaleY: 1,
        offsetX: 0,
        offsetY: 0,
        displayWidth: 0,
        displayHeight: 0,
      };
    }

    const container = containerRef.current;
    const containerRect = container.getBoundingClientRect();
    const containerWidth = containerRect.width;
    const containerHeight = containerRect.height;

    const videoWidth = videoElement.videoWidth;
    const videoHeight = videoElement.videoHeight;

    if (videoWidth === 0 || videoHeight === 0) {
      return {
        scaleX: 1,
        scaleY: 1,
        offsetX: 0,
        offsetY: 0,
        displayWidth: 0,
        displayHeight: 0,
      };
    }

    // Вычисляем размеры отображаемого видео с учетом object-fit: contain
    const containerAspect = containerWidth / containerHeight;
    const videoAspect = videoWidth / videoHeight;

    let displayWidth,
      displayHeight,
      offsetX = 0,
      offsetY = 0;

    if (containerAspect > videoAspect) {
      // Контейнер шире видео - масштабируем по высоте
      displayHeight = containerHeight;
      displayWidth = displayHeight * videoAspect;
      offsetX = (containerWidth - displayWidth) / 2;
    } else {
      // Контейнер выше видео - масштабируем по ширине
      displayWidth = containerWidth;
      displayHeight = displayWidth / videoAspect;
      offsetY = (containerHeight - displayHeight) / 2;
    }

    return {
      scaleX: videoWidth / displayWidth,
      scaleY: videoHeight / displayHeight,
      offsetX,
      offsetY,
      displayWidth,
      displayHeight,
    };
  }, [videoElement, containerRef]);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (!isActive || !containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      setIsDrawing(true);
      setStartPoint({ x, y });
      setCurrentSelection(null);
    },
    [isActive, containerRef],
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isDrawing || !startPoint || !containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const currentX = e.clientX - rect.left;
      const currentY = e.clientY - rect.top;

      const scale = getVideoScale();

      // Ограничиваем выделение областью видео
      const minX = scale.offsetX;
      const maxX = scale.offsetX + scale.displayWidth;
      const minY = scale.offsetY;
      const maxY = scale.offsetY + scale.displayHeight;

      const clampedStartX = Math.max(minX, Math.min(maxX, startPoint.x));
      const clampedStartY = Math.max(minY, Math.min(maxY, startPoint.y));
      const clampedCurrentX = Math.max(minX, Math.min(maxX, currentX));
      const clampedCurrentY = Math.max(minY, Math.min(maxY, currentY));

      const selection = {
        x: Math.min(clampedStartX, clampedCurrentX),
        y: Math.min(clampedStartY, clampedCurrentY),
        width: Math.abs(clampedCurrentX - clampedStartX),
        height: Math.abs(clampedCurrentY - clampedStartY),
      };

      setCurrentSelection(selection);
    },
    [isDrawing, startPoint, containerRef, getVideoScale],
  );

  const handleMouseUp = useCallback(() => {
    if (!isDrawing || !currentSelection) return;

    setIsDrawing(false);
    setStartPoint(null);

    // Конвертируем координаты в реальные координаты видео
    const scale = getVideoScale();

    const realSelection = {
      x: Math.round((currentSelection.x - scale.offsetX) * scale.scaleX),
      y: Math.round((currentSelection.y - scale.offsetY) * scale.scaleY),
      width: Math.round(currentSelection.width * scale.scaleX),
      height: Math.round(currentSelection.height * scale.scaleY),
    };

    // Проверяем, что область достаточно большая
    if (realSelection.width > 10 && realSelection.height > 10) {
      // Трекинг: выделение области для скриншота
      import("@/lib/analytics").then(({ trackEvent }) => {
        trackEvent("live_intrw_screenshot_area_selection_made");
      });
      onAreaSelected(realSelection);
      // Сразу убираем выделение после скриншота
      setCurrentSelection(null);
    } else {
      setCurrentSelection(null);
    }
  }, [isDrawing, currentSelection, getVideoScale, onAreaSelected]);

  if (!isActive) return null;

  return (
    <div
      className="absolute inset-0 cursor-crosshair"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={() => {
        if (isDrawing) {
          setIsDrawing(false);
          setStartPoint(null);
          setCurrentSelection(null);
        }
      }}
    >
      {/* Рамка выделенной области */}
      {currentSelection && (
        <div
          className="absolute bg-transparent border-2 border-cyan-400 border-dashed pointer-events-none"
          style={{
            left: currentSelection.x,
            top: currentSelection.y,
            width: currentSelection.width,
            height: currentSelection.height,
          }}
        />
      )}

      {/* Инструкция */}
      <div className="absolute top-4 left-4 bg-slate-800 text-white px-3 py-2 rounded-lg shadow-lg">
        <p className="text-sm font-medium">Выделите область для скриншота</p>
        <p className="text-xs text-slate-300 mt-1">
          Скриншот будет сделан автоматически
        </p>
      </div>

      {/* Кнопка отмены */}
      <button
        onClick={onCancel}
        className="absolute top-4 right-4 bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-lg shadow-lg transition-colors"
      >
        Отмена
      </button>
    </div>
  );
};

export default VideoAreaSelector;
