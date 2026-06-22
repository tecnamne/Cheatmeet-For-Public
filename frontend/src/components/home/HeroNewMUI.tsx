"use client";

import { Box, Typography, Stack, Button } from "@mui/material";
import { ArrowForward, PlayArrow } from "@mui/icons-material";
import { useCallback, useEffect, useRef, useState } from "react";
import { trackEvent } from "@/lib/analytics";

const HERO_DEMO_SOURCES = [
  {
    src: "/videos/hero-demo/hero-demo-1080p.mp4",
    type: "video/mp4",
    media: "(min-width: 1024px)",
  },
  {
    src: "/videos/hero-demo/hero-demo-720p.mp4",
    type: "video/mp4",
  },
  {
    src: "/videos/hero-demo/hero-demo-1080p.webm",
    type: "video/webm",
    media: "(min-width: 1024px)",
  },
  {
    src: "/videos/hero-demo/hero-demo-720p.webm",
    type: "video/webm",
  },
];

const HERO_DEMO_POSTER = "/videos/hero-demo/hero-demo-poster.jpg";
const HERO_DEMO_HLS_MASTER = "/videos/hero-demo/hls/master.m3u8";

export default function HeroMUI() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<import("hls.js").default | null>(null);
  const hoverPausedRef = useRef(false);
  const [isUserPaused, setIsUserPaused] = useState(false);
  const [isHlsReady, setIsHlsReady] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    let isMounted = true;

    const markReady = () => {
      if (isMounted) {
        setIsHlsReady(true);
      }
    };

    const fallbackToMp4 = () => {
      if (!video) {
        return;
      }
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.removeAttribute("src");
      video.load();
    };

    const setupHls = async () => {
      if (!video) {
        return;
      }

      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = HERO_DEMO_HLS_MASTER;
        markReady();
        return;
      }

      const { default: Hls } = await import("hls.js");
      if (!isMounted || !Hls.isSupported()) {
        return;
      }

      const hls = new Hls({
        backBufferLength: 30,
        maxBufferLength: 30,
        maxMaxBufferLength: 60,
        manifestLoadingTimeOut: 20000,
        fragLoadingTimeOut: 20000,
      });

      hlsRef.current = hls;
      hls.loadSource(HERO_DEMO_HLS_MASTER);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        markReady();
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) {
          return;
        }
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          hls.startLoad();
          return;
        }
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
          return;
        }
        fallbackToMp4();
      });
    };

    setupHls();

    return () => {
      isMounted = false;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, []);

  const handlePrimaryCtaClick = () => {
    trackEvent("mrk_cta_clicked", {
      cta_id: "hero_start_free",
      cta_label: "Начать бесплатно",
      section: "hero",
      destination_path: "/register",
    });
  };

  const handleDemoCtaClick = () => {
    trackEvent("mrk_cta_clicked", {
      cta_id: "hero_watch_demo",
      cta_label: "Смотреть демо",
      section: "hero",
      destination_path: "#how",
    });

    const demoElement = document.getElementById("hero-demo");
    if (!demoElement) {
      return;
    }

    const headerOffset = 80;
    const elementPosition = demoElement.getBoundingClientRect().top;
    const offsetPosition =
      elementPosition + window.pageYOffset - headerOffset;

    window.scrollTo({
      top: offsetPosition,
      behavior: "smooth",
    });
  };

  const handleVideoMouseEnter = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.paused) {
      return;
    }
    hoverPausedRef.current = true;
    video.pause();
  }, []);

  const handleVideoMouseLeave = useCallback(() => {
    const video = videoRef.current;
    if (!video || !hoverPausedRef.current || isUserPaused) {
      hoverPausedRef.current = false;
      return;
    }
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => undefined);
    }
    hoverPausedRef.current = false;
  }, [isUserPaused]);

  const handleVideoPause = useCallback(() => {
    if (hoverPausedRef.current) {
      return;
    }
    setIsUserPaused(true);
  }, []);

  const handleVideoPlay = useCallback(() => {
    hoverPausedRef.current = false;
    setIsUserPaused(false);
  }, []);

  return (
    <Box
      component="section"
      id="hero"
      sx={{
        minHeight: { xs: "auto", md: "calc(100vh - 80px)" },
        backgroundColor: "var(--color-brand-bg)",
        position: "relative",
        overflow: "hidden",
        pt: 20,
        pb: { xs: 8, md: 12 },
        px: { xs: 3, lg: 4 },
      }}
    >
      <Box
        sx={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: { xs: 520, sm: 600, md: 720 },
          borderBottomLeftRadius: { xs: 28, sm: 36, md: 44 },
          borderBottomRightRadius: { xs: 28, sm: 36, md: 44 },
          background:
            "radial-gradient(circle at 18% 22%, var(--color-primary-08) 0%, transparent 48%), radial-gradient(circle at 85% 35%, var(--color-glow-light) 0%, transparent 55%)",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />
      <Box
        sx={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: { xs: 520, sm: 600, md: 720 },
          borderBottomLeftRadius: { xs: 28, sm: 36, md: 44 },
          borderBottomRightRadius: { xs: 28, sm: 36, md: 44 },
          opacity: 0.85,
          backgroundImage:
            "radial-gradient(circle 1px, var(--color-glow-light) 1px, transparent 0)",
          backgroundSize: "36px 36px",
          pointerEvents: "none",
          zIndex: 0,
          maskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 55%, rgba(0,0,0,0) 100%)",
        }}
      />
      <Box sx={{ maxWidth: "1152px", mx: "auto", position: "relative", zIndex: 1 }}>
        <Box sx={{ maxWidth: 980, mx: "auto" }}>
          <Stack spacing={{ xs: 3, md: 4 }} sx={{ alignItems: "center", textAlign: "center" }}>
            <Typography
              variant="h1"
              component="h1"
              sx={{
                fontSize: { xs: "2.25rem", sm: "2.75rem", md: "3.5rem" },
                fontWeight: 900,
                letterSpacing: "-0.04em",
                lineHeight: 1.06,
                color: "var(--color-brand-secondary)",
                maxWidth: 920,
              }}
            >
              AI для собеседований
              <br />
              <Box component="span" sx={{ color: "var(--color-brand-primary)" }}>
                во вкладке браузера
              </Box>
            </Typography>

            <Typography
              sx={{
                fontSize: { xs: "1rem", md: "1.125rem" },
                color: "var(--color-text-muted)",
                lineHeight: 1.6,
                maxWidth: 760,
              }}
            >
              Можно читать с экрана, можно по диагонали. Незаметен для интервьюера, полезен для тебя
            </Typography>

            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2}
              sx={{ justifyContent: "center" }}
            >
              <Button
                href="/register"
                component="a"
                onClick={handlePrimaryCtaClick}
                endIcon={<ArrowForward />}
                sx={{
                  backgroundColor: "var(--color-brand-primary)",
                  color: "var(--color-brand-secondary)",
                  fontWeight: 900,
                  fontSize: { xs: "16px", md: "18px" },
                  px: { xs: 3.5, md: 4.5 },
                  py: { xs: 1.5, md: 1.75 },
                  borderRadius: "14px",
                  textTransform: "none",
                  transition: "all 0.16s ease",
                  "&:hover": {
                    backgroundColor: "var(--color-primary-90)",
                    transform: "translateY(-2px)",
                  },
                }}
              >
                Попробовать
              </Button>

              <Button
                component="button"
                type="button"
                onClick={handleDemoCtaClick}
                endIcon={<PlayArrow />}
                sx={{
                  backgroundColor: "rgba(var(--color-brand-bg-rgb), 0.25)",
                  border: "1px solid var(--color-border-muted)",
                  color: "var(--color-brand-secondary)",
                  fontWeight: 800,
                  fontSize: { xs: "16px", md: "18px" },
                  px: { xs: 3.5, md: 4.5 },
                  py: { xs: 1.5, md: 1.75 },
                  borderRadius: "14px",
                  textTransform: "none",
                  backdropFilter: "blur(10px)",
                  "&:hover": {
                    backgroundColor: "rgba(var(--color-brand-bg-rgb), 0.35)",
                  },
                }}
              >
                Демо
              </Button>
            </Stack>
          </Stack>

          <Box id="hero-demo" sx={{ mt: { xs: 4, md: 6 } }}>
            <Box
              sx={{
                position: "relative",
                borderRadius: "24px",
                border: "1px solid var(--color-border-muted)",
                background:
                  "linear-gradient(180deg, rgba(var(--color-brand-card-rgb), 0.9) 0%, rgba(var(--color-brand-bg-rgb), 0.55) 100%)",
                overflow: "hidden",
                boxShadow:
                  "0 0 0 1px var(--color-border-muted), 0 18px 48px var(--color-black-30)",
              }}
            >
                <Box
                  sx={{
                    position: "relative",
                    width: "100%",
                    aspectRatio: "16 / 9",
                    backgroundColor: "var(--color-brand-bg)",
                  }}
                >
                  <Box
                    component="video"
                    ref={videoRef}
                    data-testid="hero-demo-video"
                    data-hls-ready={isHlsReady ? "true" : "false"}
                    aria-label="Демо интерфейса во время интервью"
                    autoPlay
                    loop
                    muted
                    playsInline
                    controls
                    preload="metadata"
                  poster={HERO_DEMO_POSTER}
                  onMouseEnter={handleVideoMouseEnter}
                  onMouseLeave={handleVideoMouseLeave}
                  onPause={handleVideoPause}
                  onPlay={handleVideoPlay}
                  sx={{
                    width: "100%",
                    height: "100%",
                    display: "block",
                    objectFit: "cover",
                    backgroundColor: "var(--color-brand-bg)",
                  }}
                >
                  {HERO_DEMO_SOURCES.map((source) => (
                    <source key={source.src} src={source.src} type={source.type} media={source.media} />
                  ))}
                  Ваш браузер не поддерживает воспроизведение видео.
                </Box>
              </Box>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
