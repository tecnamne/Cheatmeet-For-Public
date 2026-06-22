/**
 * SidebarMUI - Коллапсируемый сайдбар дашборда с MUI7
 *
 * Использует MUI Drawer с двумя режимами: expanded (320px) и collapsed (64px).
 * Показывает профиль, меню навигации с иконками.
 *
 * @example
 * <SidebarMUI
 *   activeTab="interview"
 *   onTabChange={setTab}
 *   menuItems={menuItems}
 *   isCollapsed={false}
 *   onToggle={toggleSidebar}
 * />
 */

import React from "react";
import {
  Box,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  Avatar,
  Tooltip,
} from "@mui/material";
import {
  ChevronLeft,
  PersonOutline,
  ChatBubbleOutline,
  WorkOutline,
  AccessTimeOutlined,
  LogoutOutlined,
} from "@mui/icons-material";
import HeaderMUI from "./HeaderMUI";
import UserProfileCard from "../ui/UserProfileCard";
import UpgradeButton from "../ui/UpgradeButton";
import ProfileSection from "./ProfileSection";
import ToolsSection from "./ToolsSection";
import type { MenuItem } from "../types/menu";

interface SidebarMUIProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  menuItems: MenuItem[];
  profileData?: {
    name: string;
    email: string;
  } | null;
  planData?: {
    planName: string;
    remainingMinutes: number;
  } | null;
  isLoadingProfile?: boolean;
  isCollapsed: boolean;
  onToggle: () => void;
  onChangePassword?: () => void;
  onDeleteAccount?: () => void;
}

const SidebarMUI: React.FC<SidebarMUIProps> = ({
  activeTab,
  onTabChange,
  menuItems,
  profileData,
  planData,
  isLoadingProfile = false,
  isCollapsed,
  onToggle,
  onChangePassword,
  onDeleteAccount,
}) => {
  // Иконки для пунктов меню
  const getMenuIcon = (tabId: string) => {
    switch (tabId) {
      case "profile":
        return <PersonOutline sx={{ fontSize: 20 }} />;
      case "interview":
        return <ChatBubbleOutline sx={{ fontSize: 20 }} />;
      case "my-interviews":
        return <WorkOutline sx={{ fontSize: 20 }} />;
      case "past-interviews":
        return <AccessTimeOutlined sx={{ fontSize: 20 }} />;
      case "logout":
        return <LogoutOutlined sx={{ fontSize: 20 }} />;
      default:
        return null;
    }
  };

  const drawerWidth = isCollapsed ? 64 : 320;

  return (
    <Drawer
      variant="permanent"
      sx={(theme) => ({
        width: drawerWidth,
        flexShrink: 0,
        transition: "width 0.3s ease-in-out",
        zIndex: theme.zIndex.drawer,
        "& .MuiDrawer-paper": {
          width: drawerWidth,
          boxSizing: "border-box",
          backgroundColor: "var(--color-brand-card)",
          borderRight: "none",
          transition: "width 0.3s ease-in-out",
          overflow: "visible",
          zIndex: theme.zIndex.drawer,
        },
      })}
    >
      {/* Header с логотипом */}
      <Box sx={{ position: "relative" }}>
        <HeaderMUI isCollapsed={isCollapsed} />

        {/* Кнопка сворачивания */}
        <IconButton
          onClick={onToggle}
          sx={(theme) => ({
            position: "absolute",
            top: isCollapsed ? "54px" : "38px",
            right: "8px",
            transform: "translateY(-50%)",
            width: 24,
            height: 24,
            backgroundColor: "var(--color-brand-input)",
            border: "1px solid rgba(148, 163, 184, 0.2)",
            color: "rgba(148, 163, 184, 0.8)",
            zIndex: theme.zIndex.drawer + 1,
            "&:hover": {
              backgroundColor: "rgba(71, 85, 105, 1)",
              color: "white",
            },
          })}
          title={isCollapsed ? "Развернуть панель" : "Свернуть панель"}
        >
          <ChevronLeft
            fontSize="small"
            sx={{
              transform: isCollapsed ? "rotate(180deg)" : "rotate(0deg)",
              transition: "transform 0.3s ease-in-out",
            }}
          />
        </IconButton>
      </Box>

      {/* Expanded content */}
      {!isCollapsed && (
        <Box
          sx={{
            mt: 2,
            px: 3,
            opacity: isCollapsed ? 0 : 1,
            transition: "opacity 0.3s ease-in-out",
            pointerEvents: isCollapsed ? "none" : "auto",
          }}
        >
          <UserProfileCard
            profileData={profileData}
            planData={planData}
            isLoading={isLoadingProfile}
            onChangePassword={onChangePassword}
            onDeleteAccount={onDeleteAccount}
          />
          <UpgradeButton plan={planData?.planName} />
        </Box>
      )}

      {!isCollapsed && (
        <>
          <ProfileSection
            activeTab={activeTab}
            onTabChange={onTabChange}
            isLoadingProfile={isLoadingProfile}
          />
          <ToolsSection
            activeTab={activeTab}
            onTabChange={onTabChange}
            menuItems={menuItems}
          />
        </>
      )}

      {/* Collapsed content - только иконки */}
      {isCollapsed && (
        <List sx={{ mt: 2, px: 1 }}>
          {/* Профиль аватар */}
          <ListItem
            disablePadding
            sx={{ mb: 1.5, display: "flex", justifyContent: "center" }}
          >
            <Avatar
              sx={{
                width: 32,
                height: 32,
                backgroundColor: "var(--color-brand-primary)",
                fontSize: "0.875rem",
                fontWeight: "bold",
              }}
            >
              {profileData?.name?.charAt(0) || "U"}
            </Avatar>
          </ListItem>

          {/* Иконки меню */}
          {[
            "profile",
            "interview",
            "my-interviews",
            "past-interviews",
            "logout",
          ].map((tabId) => {
            const menuItem = menuItems.find((item) => item.id === tabId);
            const isActive = activeTab === tabId;
            const isLogout = tabId === "logout";

            return (
              <Tooltip
                key={tabId}
                title={menuItem?.label || tabId}
                placement="right"
              >
                <ListItem disablePadding sx={{ mb: 0.75 }}>
                  <ListItemButton
                    onClick={() => onTabChange(tabId)}
                    sx={{
                      minHeight: 40,
                      justifyContent: "center",
                      px: 1.25,
                      borderRadius: 2,
                      backgroundColor: isActive
                        ? isLogout
                          ? "rgba(239, 68, 68, 1)"
                          : "var(--color-brand-primary)"
                        : "var(--color-brand-input)",
                      color: isActive ? "white" : "rgba(148, 163, 184, 0.8)",
                      "&:hover": {
                        backgroundColor: isActive
                          ? isLogout
                            ? "rgba(239, 68, 68, 0.9)"
                            : "var(--color-brand-primary)"
                          : "rgba(71, 85, 105, 1)",
                        color:
                          isLogout && !isActive
                            ? "rgba(248, 113, 113, 1)"
                            : "white",
                      },
                      position: "relative",
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: 0,
                        justifyContent: "center",
                        color: "inherit",
                      }}
                    >
                      {getMenuIcon(tabId)}
                    </ListItemIcon>
                    {/* Индикатор для активного интервью */}
                    {menuItem?.hasIndicator && (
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
              </Tooltip>
            );
          })}
        </List>
      )}
    </Drawer>
  );
};

export default SidebarMUI;
