import React from "react";
import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
} from "@mui/material";
import {
  ChatBubbleOutline,
  WorkOutline,
  AccessTimeOutlined,
  LogoutOutlined,
  ChevronRight,
} from "@mui/icons-material";
import type { MenuItem } from "../types/menu";

interface ToolsSectionProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  menuItems: MenuItem[];
}

/**
 * ToolsSectionMUI - секция инструментов в sidebar (MUI7)
 * Отображает меню навигации по разделам: интервью, прошлые, выход
 */
const ToolsSection: React.FC<ToolsSectionProps> = ({
  activeTab,
  onTabChange,
  menuItems,
}) => {
  const toolsItems = menuItems.filter((item) =>
    [
      "interview",
      "my-interviews",
      "preparation",
      "interviews",
      "past-interviews",
      "resume",
    ].includes(item.id),
  );
  const settingsItems = menuItems.filter((item) =>
    ["change-password", "link-email", "logout"].includes(item.id),
  );

  // Мапа иконок Lucide
  const getIcon = (iconName: string) => {
    const iconMap: { [key: string]: React.ReactNode } = {
      interview: <ChatBubbleOutline sx={{ fontSize: 20 }} />,
      "message-square": <ChatBubbleOutline sx={{ fontSize: 20 }} />,
      briefcase: <WorkOutline sx={{ fontSize: 20 }} />,
      history: <AccessTimeOutlined sx={{ fontSize: 20 }} />,
      clock: <AccessTimeOutlined sx={{ fontSize: 20 }} />,
      logout: <LogoutOutlined sx={{ fontSize: 20 }} />,
    };
    return iconMap[iconName] || <ChatBubbleOutline sx={{ fontSize: 20 }} />;
  };

  return (
    <Box sx={{ px: 3, pt: 0, pb: 3 }}>
      <List sx={{ p: 0 }}>
        {/* Инструменты */}
        {toolsItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <ListItem key={item.id} disablePadding sx={{ mb: 1 }}>
              <ListItemButton
                onClick={() => onTabChange(item.id)}
                sx={{
                  px: 2,
                  py: 1.5,
                  borderRadius: 2,
                  backgroundColor: isActive
                    ? "var(--color-brand-primary)"
                    : "var(--color-brand-input)",
                  color: "white",
                  border: isActive
                    ? "1px solid var(--color-brand-primary)"
                    : "1px solid transparent",
                  transition: "all 0.2s ease-in-out",
                  "&:hover": {
                    backgroundColor: isActive
                      ? "var(--color-brand-primary)"
                      : "rgba(71, 85, 105, 1)",
                    color: "white",
                  },
                  position: "relative",
                }}
              >
                <ListItemIcon sx={{ minWidth: 36, color: "inherit" }}>
                  {getIcon(item.icon)}
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  primaryTypographyProps={{
                    sx: {
                      fontWeight: 500,
                      fontSize: "0.938rem",
                    },
                  }}
                />
                <ChevronRight sx={{ fontSize: 16, marginLeft: "auto" }} />
                {/* Индикатор активного интервью */}
                {item.hasIndicator && (
                  <Box
                    sx={{
                      position: "absolute",
                      top: -4,
                      right: -4,
                      width: 8,
                      height: 8,
                      backgroundColor: "rgba(239, 68, 68, 1)",
                      borderRadius: "50%",
                      animation:
                        "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
                      "@keyframes pulse": {
                        "0%, 100%": {
                          opacity: 1,
                        },
                        "50%": {
                          opacity: 0.5,
                        },
                      },
                    }}
                  />
                )}
              </ListItemButton>
            </ListItem>
          );
        })}

        {/* Настройки и выход */}
        {settingsItems.map((item) => {
          const isActive = activeTab === item.id;
          const isLogout = item.id === "logout";

          return (
            <ListItem key={item.id} disablePadding sx={{ mb: 1 }}>
              <ListItemButton
                onClick={() => onTabChange(item.id)}
                sx={{
                  px: 2,
                  py: 1.5,
                  borderRadius: 2,
                  backgroundColor: isActive
                    ? isLogout
                      ? "rgba(239, 68, 68, 1)"
                      : "var(--color-brand-primary)"
                    : "var(--color-brand-input)",
                  color: isActive
                    ? "white"
                    : isLogout
                      ? "rgba(248, 113, 113, 1)"
                      : "white",
                  border: isActive
                    ? isLogout
                      ? "1px solid rgba(239, 68, 68, 1)"
                      : "1px solid var(--color-brand-primary)"
                    : "1px solid transparent",
                  transition: "all 0.2s ease-in-out",
                  "&:hover": {
                    backgroundColor: isActive
                      ? isLogout
                        ? "rgba(239, 68, 68, 0.9)"
                        : "var(--color-brand-primary)"
                      : isLogout
                        ? "rgba(127, 29, 29, 1)"
                        : "rgba(71, 85, 105, 1)",
                    color: "white",
                  },
                }}
              >
                <ListItemIcon sx={{ minWidth: 36, color: "inherit" }}>
                  {getIcon(item.icon)}
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  primaryTypographyProps={{
                    sx: {
                      fontWeight: 500,
                      fontSize: "0.938rem",
                    },
                  }}
                />
                <ChevronRight fontSize="small" sx={{ ml: "auto" }} />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
    </Box>
  );
};

export default ToolsSection;
