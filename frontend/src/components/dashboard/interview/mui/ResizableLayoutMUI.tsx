/**
 * Ресайзуемый layout для страницы интервью (MUI7)
 * 2-колоночный layout с вертикальным и горизонтальным ресайзерами
 */

"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { Box, useMediaQuery, useTheme } from "@mui/material";

interface ResizableLayoutMUIProps {
  leftPanel: React.ReactNode;
  rightTopPanel: React.ReactNode | null;
  rightBottomPanel: React.ReactNode;
  showRightTopPanel?: boolean;
}

export function ResizableLayoutMUI({
  leftPanel,
  rightTopPanel,
  rightBottomPanel,
  showRightTopPanel = true,
}: ResizableLayoutMUIProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));

  const [leftWidth, setLeftWidth] = useState(60); // % ширины левой панели
  const [rightTopHeight, setRightTopHeight] = useState(50); // % высоты верхней правой панели

  const [isDraggingVertical, setIsDraggingVertical] = useState(false);
  const [isDraggingHorizontal, setIsDraggingHorizontal] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  // Вертикальный ресайзер (левая/правая панели)
  const handleVerticalResize = useCallback(
    (e: MouseEvent) => {
      if (!containerRef.current || !isDraggingVertical || !rightTopPanel)
        return;

      const containerRect = containerRef.current.getBoundingClientRect();
      const newLeftWidth =
        ((e.clientX - containerRect.left) / containerRect.width) * 100;

      if (newLeftWidth >= 30 && newLeftWidth <= 80) {
        setLeftWidth(newLeftWidth);
      }
    },
    [isDraggingVertical, rightTopPanel],
  );

  // Горизонтальный ресайзер (верх/низ правой части)
  const handleHorizontalResize = useCallback(
    (e: MouseEvent) => {
      if (!containerRef.current || !isDraggingHorizontal || !rightTopPanel)
        return;

      const containerRect = containerRef.current.getBoundingClientRect();
      const rightPanelTop = containerRect.top;
      const rightPanelHeight = containerRect.height;
      const relativeY = e.clientY - rightPanelTop;
      const newTopHeight = (relativeY / rightPanelHeight) * 100;

      if (newTopHeight >= 20 && newTopHeight <= 80) {
        setRightTopHeight(newTopHeight);
      }
    },
    [isDraggingHorizontal, rightTopPanel],
  );

  useEffect(() => {
    if (isDraggingVertical) {
      document.addEventListener("mousemove", handleVerticalResize);
      document.addEventListener("mouseup", () => setIsDraggingVertical(false));
    }

    if (isDraggingHorizontal) {
      document.addEventListener("mousemove", handleHorizontalResize);
      document.addEventListener("mouseup", () =>
        setIsDraggingHorizontal(false),
      );
    }

    return () => {
      document.removeEventListener("mousemove", handleVerticalResize);
      document.removeEventListener("mousemove", handleHorizontalResize);
      document.removeEventListener("mouseup", () =>
        setIsDraggingVertical(false),
      );
      document.removeEventListener("mouseup", () =>
        setIsDraggingHorizontal(false),
      );
    };
  }, [
    isDraggingVertical,
    isDraggingHorizontal,
    handleVerticalResize,
    handleHorizontalResize,
  ]);

  // Mobile: вертикальный стек
  if (isMobile) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
          overflow: "hidden",
        }}
      >
        <Box sx={{ flex: 1, overflow: "auto" }}>{leftPanel}</Box>
        {rightTopPanel && (
          <Box sx={{ flex: 1, overflow: "auto" }}>{rightTopPanel}</Box>
        )}
        <Box sx={{ flex: 1, overflow: "auto" }}>{rightBottomPanel}</Box>
      </Box>
    );
  }

  // Desktop: ресайзуемый layout
  return (
    <Box
      ref={containerRef}
      sx={{
        display: "flex",
        height: "100%",
        overflow: "hidden",
        userSelect:
          isDraggingVertical || isDraggingHorizontal ? "none" : "auto",
      }}
    >
      {/* Левая панель */}
      <Box
        sx={{
          width: rightTopPanel ? `${leftWidth}%` : "100%",
          height: "100%",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {leftPanel}
      </Box>

      {/* Вертикальный ресайзер */}
      {rightTopPanel && (
        <Box
          onMouseDown={() => setIsDraggingVertical(true)}
          sx={{
            width: "4px",
            height: "100%",
            backgroundColor: isDraggingVertical
              ? "var(--color-brand-primary)"
              : "var(--color-border-muted)",
            cursor: "col-resize",
            transition: "background-color 0.2s",
            "&:hover": {
              backgroundColor: "var(--color-brand-primary)",
            },
          }}
        />
      )}

      {/* Правая панель */}
      {(rightTopPanel || rightBottomPanel) && (
        <Box
          sx={{
            width: `${100 - leftWidth}%`,
            height: "100%",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* Верхняя правая панель */}
          {showRightTopPanel && rightTopPanel && (
            <>
              <Box
                sx={{
                  height: `${rightTopHeight}%`,
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {rightTopPanel}
              </Box>

              {/* Горизонтальный ресайзер */}
              <Box
                onMouseDown={() => setIsDraggingHorizontal(true)}
                sx={{
                  width: "100%",
                  height: "4px",
                  backgroundColor: isDraggingHorizontal
                    ? "var(--color-brand-primary)"
                    : "var(--color-border-muted)",
                  cursor: "row-resize",
                  transition: "background-color 0.2s",
                  "&:hover": {
                    backgroundColor: "var(--color-brand-primary)",
                  },
                }}
              />
            </>
          )}

          {/* Нижняя правая панель */}
          <Box
            sx={{
              height:
                showRightTopPanel && rightTopPanel
                  ? `${100 - rightTopHeight}%`
                  : "100%",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {rightBottomPanel}
          </Box>
        </Box>
      )}
    </Box>
  );
}
