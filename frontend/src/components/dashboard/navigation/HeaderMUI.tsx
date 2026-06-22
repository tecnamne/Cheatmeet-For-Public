/**
 * HeaderMUI - Заголовок сайдбара с логотипом и MUI7
 *
 * Показывает полный логотип в expanded режиме, иконку в collapsed.
 *
 * @example
 * <HeaderMUI isCollapsed={false} />
 */

import React from "react";
import { Box } from "@mui/material";
import Link from "next/link";
import Image from "next/image";

interface HeaderMUIProps {
  isCollapsed: boolean;
}

const HeaderMUI: React.FC<HeaderMUIProps> = ({ isCollapsed }) => {
  return (
    <Box
      sx={{
        px: 3,
        pt: 3,
        pb: 1,
        position: "relative",
      }}
    >
      {!isCollapsed ? (
        <Box sx={{ display: "flex", alignItems: "center" }}>
          <Link href="/" style={{ textDecoration: "none" }}>
            <Box
              sx={{
                height: 32,
                position: "relative",
                transition: "opacity 0.2s",
                "&:hover": {
                  opacity: 0.8,
                },
              }}
            >
              <Image
                src="/images/ai-interview-copilot-logo.svg"
                alt="AI Interview Copilot"
                width={220}
                height={32}
                style={{ width: "auto", height: "32px" }}
              />
            </Box>
          </Link>
        </Box>
      ) : (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <Link href="/" style={{ textDecoration: "none" }}>
            <Box
              sx={{
                width: 24,
                height: 24,
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "opacity 0.2s",
                "&:hover": {
                  opacity: 0.8,
                },
              }}
            >
              <Image
                src="/images/ai-interview-copilot-icon-star.svg"
                alt="AI Interview Copilot"
                width={24}
                height={24}
                style={{ width: "100%", height: "100%" }}
              />
            </Box>
          </Link>
        </Box>
      )}
    </Box>
  );
};

export default HeaderMUI;
