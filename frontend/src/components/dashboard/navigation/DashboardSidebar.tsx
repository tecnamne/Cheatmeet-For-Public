import React from "react";
import DashboardHeader from "./DashboardHeader";
import UserProfileCard from "../ui/UserProfileCard";
import UpgradeButton from "../ui/UpgradeButton";
import ProfileSection from "./ProfileSection";
import ToolsSection from "./ToolsSection";
import type { MenuItem } from "../types/menu";

interface DashboardSidebarProps {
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
  // onChangeEmail?: () => void // Временно отключена смена email
  onDeleteAccount?: () => void;
}

const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  activeTab,
  onTabChange,
  menuItems,
  profileData,
  planData,
  isLoadingProfile = false,
  isCollapsed,
  onToggle,
  onChangePassword,
  // onChangeEmail, // Временно отключена смена email
  onDeleteAccount,
}) => {
  return (
    <div
      className={`bg-slate-800 min-h-screen transition-all duration-300 ease-in-out relative ${
        isCollapsed ? "w-16" : "w-80"
      }`}
    >
      <div className="relative">
        <DashboardHeader isCollapsed={isCollapsed} />

        {/* Кнопка сворачивания на границе сайдбара, выровненная по центру логотипа */}
        <button
          onClick={onToggle}
          className="absolute w-6 h-6 bg-slate-700 hover:bg-slate-600 rounded-full flex items-center justify-center text-gray-400 hover:text-white transition-all duration-200 border border-slate-600 z-50"
          title={isCollapsed ? "Развернуть панель" : "Свернуть панель"}
          style={{
            top: isCollapsed ? "54px" : "38px", // Центрируем относительно логотипа
            right: "-12px",
            transform: "translateY(-50%)",
          }}
        >
          <svg
            className={`w-3 h-3 transition-transform duration-300 ${isCollapsed ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>
      </div>

      {/* Развернутое содержимое - всегда рендерится, но скрывается через opacity */}
      <div
        className={`absolute top-16 left-0 w-80 transition-all duration-300 ease-in-out ${
          isCollapsed
            ? "opacity-0 pointer-events-none transform -translate-x-4"
            : "opacity-100 pointer-events-auto transform translate-x-0"
        }`}
      >
        {/* Информация о пользователе */}
        <div className="p-6">
          {/* Временно отключена смена email из UserProfileCard */}
          <UserProfileCard
            profileData={profileData}
            planData={planData}
            isLoading={isLoadingProfile}
            onChangePassword={onChangePassword}
            onDeleteAccount={onDeleteAccount}
          />
          <UpgradeButton plan={planData?.planName} />
        </div>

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
      </div>

      {/* Свернутое содержимое - всегда рендерится, но скрывается через opacity */}
      <div
        className={`absolute top-16 left-0 w-16 transition-all duration-300 ease-in-out ${
          isCollapsed
            ? "opacity-100 pointer-events-auto transform translate-x-0"
            : "opacity-0 pointer-events-none transform translate-x-4"
        }`}
      >
        <div className="p-2 flex flex-col items-center space-y-3 text-white">
          {/* Иконка профиля */}
          <div className="w-8 h-8 bg-cyan-600 rounded-lg flex items-center justify-center">
            <span className="text-white text-sm font-bold">
              {profileData?.name?.charAt(0) || "U"}
            </span>
          </div>

          {/* Резюме и профиль */}
          <button
            onClick={() => onTabChange("profile")}
            className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
              activeTab === "profile"
                ? "bg-cyan-600 text-white"
                : "bg-slate-700 text-white hover:text-white hover:bg-slate-600"
            }`}
            title="Резюме"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21M16 7C16 9.20914 14.2091 11 12 11C9.79086 11 8 9.20914 8 7C8 4.79086 9.79086 3 12 3C14.2091 3 16 4.79086 16 7Z"
              />
            </svg>
          </button>

          {/* Новое интервью */}
          <button
            onClick={() => onTabChange("interview")}
            className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors relative ${
              activeTab === "interview"
                ? "bg-cyan-600 text-white"
                : "bg-slate-700 text-white hover:text-white hover:bg-slate-600"
            }`}
            title="Новое интервью"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 15C21 15.5304 20.7893 16.0391 20.4142 16.4142C20.0391 16.7893 19.5304 17 19 17H7L3 21V5C3 4.46957 3.21071 3.96086 3.58579 3.58579C3.96086 3.21071 4.46957 3 5 3H19C19.5304 3 20.0391 3.21071 20.4142 3.58579C20.7893 3.96086 21 4.46957 21 5V15Z"
              />
            </svg>
            {menuItems.find((item) => item.id === "interview")
              ?.hasIndicator && (
              <div className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            )}
          </button>

          {/* Мои собеседования */}
          <button
            onClick={() => onTabChange("my-interviews")}
            className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
              activeTab === "my-interviews"
                ? "bg-cyan-600 text-white"
                : "bg-slate-700 text-white hover:text-white hover:bg-slate-600"
            }`}
            title="Мои собеседования"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M16 21V5C16 4.46957 15.7893 3.96086 15.4142 3.58579C15.0391 3.21071 14.5304 3 14 3H10C9.46957 3 8.96086 3.21071 8.58579 3.58579C8.21071 3.96086 8 4.46957 8 5V21M4 7H20C21.1046 7 22 7.89543 22 9V19C22 20.1046 21.1046 21 20 21H4C2.89543 21 2 20.1046 2 19V9C2 7.89543 2.89543 7 4 7Z"
              />
            </svg>
          </button>

          {/* Прошлые интервью */}
          <button
            onClick={() => onTabChange("past-interviews")}
            className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
              activeTab === "past-interviews"
                ? "bg-cyan-600 text-white"
                : "bg-slate-700 text-white hover:text-white hover:bg-slate-600"
            }`}
            title="Прошлые интервью"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 6V12L16 14M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
              />
            </svg>
          </button>

          {/* Выход */}
          <button
            onClick={() => onTabChange("logout")}
            className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
              activeTab === "logout"
                ? "bg-red-600 text-white"
                : "bg-slate-700 text-gray-400 hover:text-red-400 hover:bg-slate-600"
            }`}
            title="Выход"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V5C3 4.46957 3.21071 3.96086 3.58579 3.58579C3.96086 3.21071 4.46957 3 5 3H9M16 17L21 12M21 12L16 7M21 12H9"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default DashboardSidebar;
