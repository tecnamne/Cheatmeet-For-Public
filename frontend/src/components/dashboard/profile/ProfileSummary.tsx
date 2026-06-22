import React from "react";
import type { UserProfile } from "../types/profile";

interface ProfileSummaryProps {
  userProfile: UserProfile;
}

const ProfileSummary: React.FC<ProfileSummaryProps> = ({ userProfile }) => {
  return (
    <div className="bg-slate-800 border border-cyan-500/20 rounded-lg p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-cyan-500 rounded-lg flex items-center justify-center text-white">
          <svg
            className="w-6 h-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
            />
          </svg>
        </div>
        <div>
          <h3 className="text-cyan-400 text-lg font-semibold">Ваш профиль</h3>
          <p className="text-gray-400 text-sm">
            Информация, которую мы знаем о вас
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="bg-slate-700 rounded-lg p-4">
          <h4 className="text-white font-medium mb-2">Основная информация</h4>
          <div className="text-sm text-gray-300 space-y-1">
            <div>
              <strong>Имя:</strong> {userProfile.name || "Не указано"}
            </div>
            <div>
              <strong>Email:</strong> {userProfile.email || "Не указано"}
            </div>
            <div>
              <strong>Авторизация:</strong> Credentials
            </div>
          </div>
        </div>

        {userProfile.resume && (
          <div className="bg-slate-700 rounded-lg p-4">
            <h4 className="text-white font-medium mb-2">Документы</h4>
            <div className="text-sm text-gray-300">
              <div>
                <strong>Резюме:</strong> {userProfile.resume.name}
              </div>
            </div>
          </div>
        )}

        {userProfile.experience && (
          <div className="bg-slate-700 rounded-lg p-4">
            <h4 className="text-white font-medium mb-2">Опыт работы</h4>
            <div className="text-sm text-gray-300">
              <div>{userProfile.experience}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfileSummary;
