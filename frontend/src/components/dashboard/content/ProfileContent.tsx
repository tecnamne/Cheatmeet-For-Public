import React from "react";
import ResumeUpload from "../profile/ResumeUpload";
import PersonalInfo from "../profile/PersonalInfo";
import PersonalInfoSkeleton from "../profile/PersonalInfoSkeleton";
import type { ProfileProps } from "../types/profile";

interface ProfileContentProps extends ProfileProps {
  isLoadingProfile?: boolean;
}

const ProfileContent: React.FC<ProfileContentProps> = ({
  userProfile,
  handlers,
  isLoadingProfile = false,
}) => {
  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-y-auto max-h-[calc(100vh-1.5rem)]">
        <div className="space-y-6">
          {/* Блок загрузки резюме */}
          <ResumeUpload
            resume={userProfile.resume}
            resumeFilename={userProfile.resumeFilename}
            resumeInfo={userProfile.resumeInfo}
            onUpload={handlers.handleResumeUpload}
            onDownload={handlers.handleResumeDownload}
            onReplace={handlers.handleResumeReplace}
            onRemove={handlers.handleResumeRemove}
          />

          <div className="bg-slate-800 rounded-lg p-6">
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
                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                  />
                </svg>
              </div>
              <div>
                <h3 className="text-cyan-400 text-lg font-semibold">
                  Информация о себе
                </h3>
                <p className="text-gray-400 text-sm">
                  Расскажите кратко о своем опыте и образовании
                </p>
              </div>
            </div>

            {/* Блок информации о себе - показываем скелет пока загружается профиль */}
            {isLoadingProfile ? (
              <PersonalInfoSkeleton />
            ) : (
              <PersonalInfo
                userProfile={userProfile}
                onUpdate={handlers.handleProfileUpdate}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileContent;
