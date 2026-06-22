import React, { useState, useRef, useEffect } from "react";

interface SplitLayoutProps {
  leftPanel: React.ReactNode;
  rightPanel: React.ReactNode;
  bottomPanel?: React.ReactNode;
  showBottomPanel?: boolean;
}

const SplitLayout: React.FC<SplitLayoutProps> = ({
  leftPanel,
  rightPanel,
  bottomPanel,
  showBottomPanel = true,
}) => {
  const [horizontalSplit, setHorizontalSplit] = useState(50); // Процент для левой панели
  const [verticalSplit, setVerticalSplit] = useState(60); // Процент для верхней части
  const horizontalDragRef = useRef(false);
  const verticalDragRef = useRef(false);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (horizontalDragRef.current) {
        const container = document.getElementById("split-container");
        if (container) {
          const rect = container.getBoundingClientRect();
          const newSplit = ((e.clientX - rect.left) / rect.width) * 100;
          setHorizontalSplit(Math.max(20, Math.min(80, newSplit)));
        }
      }

      if (verticalDragRef.current && showBottomPanel) {
        const container = document.getElementById("split-container");
        if (container) {
          const rect = container.getBoundingClientRect();
          const newSplit = ((e.clientY - rect.top) / rect.height) * 100;
          setVerticalSplit(Math.max(30, Math.min(80, newSplit)));
        }
      }
    };

    const handleMouseUp = () => {
      horizontalDragRef.current = false;
      verticalDragRef.current = false;
      document.body.style.cursor = "default";
      document.body.style.userSelect = "auto";
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [showBottomPanel]);

  const handleHorizontalDragStart = () => {
    horizontalDragRef.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  };

  const handleVerticalDragStart = () => {
    if (showBottomPanel) {
      verticalDragRef.current = true;
      document.body.style.cursor = "row-resize";
      document.body.style.userSelect = "none";
    }
  };

  return (
    <div id="split-container" className="flex flex-col h-full bg-slate-900">
      {/* Верхняя часть */}
      <div
        className="flex flex-1 min-h-0"
        style={{ height: showBottomPanel ? `${verticalSplit}%` : "100%" }}
      >
        {/* Левая панель */}
        <div
          className="bg-slate-800 border-r border-slate-700/50 flex flex-col"
          style={{ width: `${horizontalSplit}%` }}
        >
          {leftPanel}
        </div>

        {/* Горизонтальный разделитель */}
        <div
          className="w-1 bg-slate-600 hover:bg-cyan-500 cursor-col-resize transition-colors duration-200 flex-shrink-0 group relative"
          onMouseDown={handleHorizontalDragStart}
        >
          <div className="absolute inset-y-0 left-0 w-1 bg-cyan-500 opacity-0 group-hover:opacity-100 transition-opacity duration-200"></div>
        </div>

        {/* Правая панель */}
        <div className="bg-slate-800 flex flex-col flex-1 min-w-0">
          {rightPanel}
        </div>
      </div>

      {/* Нижняя часть (видео) - показываем только если showBottomPanel = true */}
      {showBottomPanel && bottomPanel && (
        <>
          {/* Вертикальный разделитель */}
          <div
            className="h-1 bg-slate-600 hover:bg-cyan-500 cursor-row-resize transition-colors duration-200 flex-shrink-0 group relative"
            onMouseDown={handleVerticalDragStart}
          >
            <div className="absolute inset-x-0 top-0 h-1 bg-cyan-500 opacity-0 group-hover:opacity-100 transition-opacity duration-200"></div>
          </div>

          {/* Нижняя панель */}
          <div
            className="bg-slate-800 border-t border-slate-700/50 flex flex-col"
            style={{ height: `${100 - verticalSplit}%` }}
          >
            {bottomPanel}
          </div>
        </>
      )}
    </div>
  );
};

export default SplitLayout;
