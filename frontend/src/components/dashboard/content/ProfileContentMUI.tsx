/**
 * ProfileContentMUI - Контент таба профиля с MUI7
 *
 * Включает загрузку резюме.
 *
 * @example
 * <ProfileContentMUI
 *   userProfile={userProfile}
 *   handlers={handlers}
 *   isLoadingProfile={false}
 * />
 */

import React from "react";
import { Box } from "@mui/material";
import ResumeUpload from "../profile/ResumeUpload";
import type { ProfileProps } from "../types/profile";

interface ProfileContentMUIProps extends ProfileProps {
  isLoadingProfile?: boolean;
  isResumeStatusLoading?: boolean;
}

const ProfileContentMUI: React.FC<ProfileContentMUIProps> = ({
  userProfile,
  handlers,
  isResumeStatusLoading = false,
}) => {
  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <Box
        sx={{
          flex: 1,
          overflowY: "auto",
          maxHeight: "calc(100vh - 1.5rem)",
        }}
      >
        {/* Блок загрузки резюме */}
        <ResumeUpload
          resume={userProfile.resume}
          resumeFilename={userProfile.resumeFilename}
          resumeInfo={userProfile.resumeInfo}
          isCheckingResume={isResumeStatusLoading}
          onUpload={handlers.handleResumeUpload}
          onDownload={handlers.handleResumeDownload}
          onReplace={handlers.handleResumeReplace}
          onRemove={handlers.handleResumeRemove}
        />
      </Box>
    </Box>
  );
};

export default ProfileContentMUI;
