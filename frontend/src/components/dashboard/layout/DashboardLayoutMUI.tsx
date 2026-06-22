/**
 * DashboardLayoutMUI - Главный контейнер дашборда с MUI7
 *
 * Управляет layout с коллапсируемым sidebar и основным контентом.
 * Сохраняет состояние sidebar в localStorage.
 *
 * @example
 * <DashboardLayoutMUI
 *   activeTab="interview"
 *   onTabChange={setTab}
 *   menuItems={menuItems}
 *   profileData={profileData}
 *   planData={planData}
 * >
 *   <TabContent />
 * </DashboardLayoutMUI>
 */

import React, { useState, useEffect } from "react";
import { Box } from "@mui/material";
import SidebarMUI from "../navigation/SidebarMUI";
import TabContainerMUI from "./TabContainerMUI";
import type { MenuItem } from "../types/menu";

interface DashboardLayoutMUIProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  menuItems: MenuItem[];
  children: React.ReactNode;
  profileData?: {
    name: string;
    email: string;
  } | null;
  planData?: {
    planName: string;
    remainingMinutes: number;
  } | null;
  isLoadingProfile?: boolean;
  // Для внешнего управления состоянием сайдбара
  sidebarCollapsed?: boolean;
  onSidebarCollapseChange?: (collapsed: boolean) => void;
  // Колбэки для модальных окон профиля
  onChangePassword?: () => void;
  // onChangeEmail?: () => void // Временно отключена смена email
  onDeleteAccount?: () => void;
}

const DashboardLayoutMUI: React.FC<DashboardLayoutMUIProps> = ({
  activeTab,
  onTabChange,
  menuItems,
  children,
  profileData,
  planData,
  isLoadingProfile = false,
  sidebarCollapsed,
  onSidebarCollapseChange,
  onChangePassword,
  // onChangeEmail, // Временно отключена смена email
  onDeleteAccount,
}) => {
  const [internalSidebarCollapsed, setInternalSidebarCollapsed] =
    useState(false);

  // Определяем, какое состояние сайдбара использовать - внешнее или внутреннее
  const isSidebarCollapsed =
    sidebarCollapsed !== undefined
      ? sidebarCollapsed
      : internalSidebarCollapsed;

  // Загружаем состояние из localStorage при монтировании, только если нет внешнего управления
  useEffect(() => {
    if (sidebarCollapsed === undefined) {
      const savedState = localStorage.getItem("sidebar-collapsed");
      if (savedState !== null) {
        setInternalSidebarCollapsed(JSON.parse(savedState));
      }
    }
  }, [sidebarCollapsed]);

  const toggleSidebar = () => {
    const newState = !isSidebarCollapsed;

    // Если есть внешний обработчик, используем его
    if (onSidebarCollapseChange) {
      onSidebarCollapseChange(newState);
    } else {
      setInternalSidebarCollapsed(newState);
      // Сохраняем состояние в localStorage только если нет внешнего управления
      localStorage.setItem("sidebar-collapsed", JSON.stringify(newState));
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        backgroundColor: "var(--color-brand-bg)",
        color: "white",
      }}
    >
      <Box sx={{ display: "flex" }}>
        <SidebarMUI
          activeTab={activeTab}
          onTabChange={onTabChange}
          menuItems={menuItems}
          profileData={profileData}
          planData={planData}
          isLoadingProfile={isLoadingProfile}
          isCollapsed={isSidebarCollapsed}
          onToggle={toggleSidebar}
          onChangePassword={onChangePassword}
          onDeleteAccount={onDeleteAccount}
        />
        <TabContainerMUI>{children}</TabContainerMUI>
      </Box>
    </Box>
  );
};

export default DashboardLayoutMUI;
