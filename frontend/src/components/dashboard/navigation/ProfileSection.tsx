import React from "react";
import {
  Box,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Skeleton,
  Stack,
} from "@mui/material";
import { PersonOutline, ChevronRight } from "@mui/icons-material";

interface ProfileSectionProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  isLoadingProfile?: boolean;
}

/**
 * ProfileSectionMUI - секция профиля в sidebar (MUI7)
 * Отображает кнопку "Резюме" с активным состоянием
 */
const ProfileSection: React.FC<ProfileSectionProps> = ({
  activeTab,
  onTabChange,
  isLoadingProfile = false,
}) => {
  const isActive = activeTab === "profile";

  return (
    <Box sx={{ px: 3, pb: 0, mb: 1 }}>
      {isLoadingProfile ? (
        // Скелетная загрузка
        <Stack direction="row" spacing={1.5} sx={{ px: 2, py: 1.5 }}>
          <Skeleton
            variant="circular"
            width={20}
            height={20}
            sx={{ bgcolor: "var(--color-brand-input)" }}
          />
          <Skeleton
            variant="rectangular"
            height={16}
            sx={{
              flex: 1,
              borderRadius: 1,
              bgcolor: "var(--color-brand-input)",
            }}
          />
          <Skeleton
            variant="circular"
            width={16}
            height={16}
            sx={{ bgcolor: "var(--color-brand-input)" }}
          />
        </Stack>
      ) : (
        <ListItem disablePadding>
          <ListItemButton
            onClick={() => onTabChange("profile")}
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
            }}
          >
            <ListItemIcon sx={{ minWidth: 36, color: "inherit" }}>
              <PersonOutline sx={{ fontSize: 20 }} />
            </ListItemIcon>
            <ListItemText
              primary="Резюме"
              primaryTypographyProps={{
                sx: {
                  fontWeight: 500,
                  fontSize: "0.938rem",
                },
              }}
            />
            <ChevronRight sx={{ fontSize: 16, marginLeft: "auto" }} />
          </ListItemButton>
        </ListItem>
      )}
    </Box>
  );
};

export default ProfileSection;
