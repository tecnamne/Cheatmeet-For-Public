/**
 * Видео панель (MUI7) - полная версия
 * Отображение video stream, скриншоты, выбор области
 */

"use client";

import React, { useEffect, useRef, useState } from "react";
import { Box, IconButton, Typography, Stack, Tooltip } from "@mui/material";
import {
  CameraAltOutlined,
  CropOutlined,
  CloseOutlined,
  VideocamOutlined,
} from "@mui/icons-material";
import VideoAreaSelector from "../VideoAreaSelector";

interface SelectionArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface VideoPanelMUIProps {
  onClose?: () => void;
  mediaStream?: MediaStream | null;
  onTakeScreenshot?: (area?: SelectionArea) => void;
  screenshotLoading?: boolean;
}

export function VideoPanelMUI({
  onClose,
  mediaStream,
  onTakeScreenshot,
  screenshotLoading = false,
}: VideoPanelMUIProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isSelectingArea, setIsSelectingArea] = useState(false);

  useEffect(() => {
    if (videoRef.current && mediaStream) {
      videoRef.current.srcObject = mediaStream;
      videoRef.current.play().catch(console.error);
    }
  }, [mediaStream]);

  const handleAreaSelected = (area: SelectionArea) => {
    setIsSelectingArea(false);
    onTakeScreenshot?.(area);
  };

  const handleCancelSelection = () => {
    setIsSelectingArea(false);
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent("live_intrw_screenshot_area_cancel_clicked", {
        session_id: "",
      });
    });
  };

  const handleFullScreenshot = () => {
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent("live_intrw_screenshot_full_clicked", {
        session_id: "",
      });
    });
    onTakeScreenshot?.();
  };

  const handleSelectArea = () => {
    import("@/lib/analytics").then(({ trackEvent }) => {
      trackEvent("live_intrw_screenshot_area_clicked", {
        session_id: "",
      });
    });
    setIsSelectingArea(true);
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        backgroundColor: "var(--color-brand-card)",
        border: "1px solid var(--color-border-muted)",
        borderRadius: "12px",
        overflow: "hidden",
      }}
    >
      {/* Хедер */}
      <Box
        sx={{
          backgroundColor: "var(--color-primary-08)",
          borderBottom: "1px solid var(--color-border-muted)",
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ px: 2, py: 1 }}
        >
          <Stack direction="row" alignItems="center" spacing={1}>
            <Box
              sx={{
                width: 32,
                height: 32,
                backgroundColor: "var(--color-primary-15)",
                borderRadius: "6px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <VideocamOutlined
                sx={{ fontSize: 18, color: "var(--color-brand-primary)" }}
              />
            </Box>
            <Typography sx={{ fontWeight: 600, color: "white" }}>
              Видео
            </Typography>
          </Stack>

          <Stack direction="row" spacing={0.5}>
            {mediaStream && onTakeScreenshot && (
              <>
                <Tooltip title="Скриншот всего видео">
                  <IconButton
                    onClick={handleFullScreenshot}
                    disabled={screenshotLoading}
                    size="small"
                    sx={{
                      color: "var(--color-text-muted)",
                      "&:hover": {
                        backgroundColor: "var(--color-muted-bg-10)",
                        color: "white",
                      },
                    }}
                  >
                    <CameraAltOutlined sx={{ fontSize: 18 }} />
                  </IconButton>
                </Tooltip>

                <Tooltip title="Выделить область для скриншота">
                  <IconButton
                    onClick={handleSelectArea}
                    disabled={screenshotLoading}
                    size="small"
                    sx={{
                      color: "var(--color-text-muted)",
                      "&:hover": {
                        backgroundColor: "var(--color-muted-bg-10)",
                        color: "white",
                      },
                    }}
                  >
                    <CropOutlined sx={{ fontSize: 18 }} />
                  </IconButton>
                </Tooltip>
              </>
            )}

            {onClose && (
              <IconButton
                onClick={() => {
                  import("@/lib/analytics").then(({ trackEvent }) => {
                    trackEvent("live_intrw_video_closed");
                  });
                  onClose();
                }}
                size="small"
                sx={{
                  color: "white",
                  "&:hover": {
                    backgroundColor: "var(--color-muted-bg-10)",
                    color: "var(--color-brand-primary)",
                  },
                }}
              >
                <CloseOutlined sx={{ fontSize: 18 }} />
              </IconButton>
            )}
          </Stack>
        </Stack>
      </Box>

      {/* Видео область */}
      <Box
        ref={containerRef}
        sx={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          p: 3,
          position: "relative",
        }}
      >
        {mediaStream ? (
          <>
            <Box
              component="video"
              ref={videoRef}
              muted
              playsInline
              sx={{
                width: "100%",
                height: "100%",
                borderRadius: "8px",
                backgroundColor: "var(--color-black-50)",
                objectFit: "contain",
              }}
            />

            <VideoAreaSelector
              videoElement={videoRef.current}
              containerRef={containerRef}
              isActive={isSelectingArea}
              onAreaSelected={handleAreaSelected}
              onCancel={handleCancelSelection}
            />
          </>
        ) : (
          <Stack alignItems="center" spacing={2}>
            <Box
              sx={{
                width: 64,
                height: 64,
                backgroundColor: "var(--color-muted-bg-10)",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <VideocamOutlined
                sx={{ fontSize: 32, color: "var(--color-text-muted)" }}
              />
            </Box>
            <Box>
              <Typography
                sx={{
                  color: "white",
                  fontSize: "0.875rem",
                  textAlign: "center",
                }}
              >
                Видео появится после начала записи
              </Typography>
              <Typography
                sx={{
                  color: "white",
                  fontSize: "0.75rem",
                  textAlign: "center",
                  mt: 0.5,
                }}
              >
                Начните запись, чтобы увидеть захваченное видео
              </Typography>
            </Box>
          </Stack>
        )}
      </Box>
    </Box>
  );
}
