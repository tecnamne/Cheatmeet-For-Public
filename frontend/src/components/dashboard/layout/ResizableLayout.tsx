"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";

interface ResizableLayoutProps {
  leftPanel: React.ReactNode;
  rightTopPanel: React.ReactNode | null;
  rightBottomPanel: React.ReactNode;
}

const ResizableLayout: React.FC<ResizableLayoutProps> = ({
  leftPanel,
  rightTopPanel,
  rightBottomPanel,
}) => {
  const [leftWidth, setLeftWidth] = useState(60); // процент ширины левой панели
  const [rightTopHeight, setRightTopHeight] = useState(50); // процент высоты верхней правой панели

  const [isDraggingVertical, setIsDraggingVertical] = useState(false);
  const [isDraggingHorizontal, setIsDraggingHorizontal] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  // Обработчик перетаскивания вертикального разделителя (левая/правая панели)
  const handleVerticalResize = useCallback(
    (e: MouseEvent) => {
      if (!containerRef.current || !isDraggingVertical || !rightTopPanel)
        return;

      const containerRect = containerRef.current.getBoundingClientRect();
      const newLeftWidth =
        ((e.clientX - containerRect.left) / containerRect.width) * 100;

      // Ограничиваем размеры
      if (newLeftWidth >= 30 && newLeftWidth <= 80) {
        setLeftWidth(newLeftWidth);
      }
    },
    [isDraggingVertical, rightTopPanel],
  );

  // Обработчик перетаскивания горизонтального разделителя (верх/низ правой части)
  const handleHorizontalResize = useCallback(
    (e: MouseEvent) => {
      if (!containerRef.current || !isDraggingHorizontal || !rightTopPanel)
        return;

      const containerRect = containerRef.current.getBoundingClientRect();
      const rightPanelTop = containerRect.top;
      const rightPanelHeight = containerRect.height;
      const relativeY = e.clientY - rightPanelTop;
      const newTopHeight = (relativeY / rightPanelHeight) * 100;

      // Ограничиваем размеры
      if (newTopHeight >= 20 && newTopHeight <= 80) {
        setRightTopHeight(newTopHeight);
      }
    },
    [isDraggingHorizontal, rightTopPanel],
  );

  // Эффекты для обработки перетаскивания
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingVertical) {
        handleVerticalResize(e);
      }
      if (isDraggingHorizontal) {
        handleHorizontalResize(e);
      }
    };

    const handleMouseUp = () => {
      setIsDraggingVertical(false);
      setIsDraggingHorizontal(false);
    };

    if (isDraggingVertical || isDraggingHorizontal) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = isDraggingVertical
        ? "col-resize"
        : "row-resize";
      document.body.style.userSelect = "none";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [
    isDraggingVertical,
    isDraggingHorizontal,
    handleVerticalResize,
    handleHorizontalResize,
  ]);

  return (
    <div ref={containerRef} className="flex h-full gap-1">
      {/* Левая панель */}
      <div
        className="flex flex-col"
        style={{ width: rightTopPanel ? `${leftWidth}%` : "50%" }}
      >
        {leftPanel}
      </div>

      {/* Вертикальный разделитель - показываем только если есть rightTopPanel */}
      {rightTopPanel && (
        <div
          className="w-1 bg-slate-600 hover:bg-cyan-500 transition-colors duration-200 cursor-col-resize flex-shrink-0 group"
          onMouseDown={() => rightTopPanel && setIsDraggingVertical(true)}
        >
          {/* Индикатор разделителя */}
          <div className="w-full h-full relative">
            <div className="absolute inset-y-0 left-1/2 transform -translate-x-1/2 w-1 bg-slate-400/50 group-hover:bg-cyan-400 transition-colors duration-200"></div>
          </div>
        </div>
      )}

      {/* Правая часть */}
      <div
        className="flex flex-col gap-1"
        style={{ width: rightTopPanel ? `${100 - leftWidth}%` : "50%" }}
      >
        {rightTopPanel && (
          <>
            {/* Верхняя правая панель */}
            <div
              className="flex flex-col"
              style={{ height: `${rightTopHeight}%` }}
            >
              {rightTopPanel}
            </div>

            {/* Горизонтальный разделитель */}
            <div
              className="h-1 bg-slate-600 hover:bg-cyan-500 transition-colors duration-200 cursor-row-resize flex-shrink-0 group"
              onMouseDown={() => rightTopPanel && setIsDraggingHorizontal(true)}
            >
              {/* Индикатор разделителя */}
              <div className="h-full w-full relative">
                <div className="absolute inset-x-0 top-1/2 transform -translate-y-1/2 h-1 bg-slate-400/50 group-hover:bg-cyan-400 transition-colors duration-200"></div>
              </div>
            </div>
          </>
        )}

        {/* Нижняя правая панель (транскрипции) */}
        <div
          className="flex flex-col"
          style={{
            height: rightTopPanel ? `${100 - rightTopHeight}%` : "100%",
          }}
        >
          {rightBottomPanel}
        </div>
      </div>
    </div>
  );
};

export default ResizableLayout;
