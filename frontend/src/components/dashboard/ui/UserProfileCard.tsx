import React from "react";
import {
  Box,
  Avatar,
  Typography,
  Stack,
  Skeleton,
  CircularProgress,
} from "@mui/material";
import { InfoOutlined, AccessTimeOutlined } from "@mui/icons-material";
import KebabMenu from "./KebabMenu";

interface UserProfileCardProps {
  profileData?: {
    name: string;
    email: string;
  } | null;
  planData?: {
    planName: string;
    remainingMinutes: number;
  } | null;
  isLoading?: boolean;
  onChangePassword?: () => void;
  // onChangeEmail?: () => void // Временно отключена смена email
  onDeleteAccount?: () => void;
}

const UserProfileCard: React.FC<UserProfileCardProps> = ({
  profileData,
  planData,
  isLoading = false,
  onChangePassword,
  // onChangeEmail, // Временно отключена смена email
  onDeleteAccount,
}) => {
  // Используем данные профиля с бэкенда
  const displayName = profileData?.name || "User";

  // Используем данные плана или дефолтные значения
  const currentPlan = planData?.planName || "FREE";
  const remainingMinutes = planData?.remainingMinutes ?? 10;

  return (
    <Box
      sx={{
        backgroundColor: "var(--color-brand-input)",
        borderRadius: 3,
        p: 2,
        mb: 2,
      }}
    >
      <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 1.5 }}>
        <Avatar
          sx={{
            width: 56,
            height: 56,
            backgroundColor: "var(--color-brand-primary)",
            color: "white",
            fontWeight: "bold",
            fontSize: "1.25rem",
            boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.3)",
          }}
        >
          {isLoading ? (
            <CircularProgress size={16} sx={{ color: "white" }} />
          ) : (
            displayName.charAt(0)?.toUpperCase() || "U"
          )}
        </Avatar>
        <Box sx={{ flex: 1 }}>
          <Typography
            variant="h6"
            sx={{
              color: "white",
              fontWeight: 600,
              fontSize: "1.125rem",
            }}
          >
            {isLoading ? (
              <Skeleton
                variant="rectangular"
                width={96}
                height={24}
                sx={{ bgcolor: "rgba(148, 163, 184, 0.2)" }}
              />
            ) : (
              displayName
            )}
          </Typography>
        </Box>
        {/* Kebab menu */}
        {!isLoading && onChangePassword && onDeleteAccount && (
          <KebabMenu
            onChangePassword={onChangePassword}
            onDeleteAccount={onDeleteAccount}
          />
        )}
      </Stack>

      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
        {/* Plan Badge */}
        <Box
          sx={{
            backgroundColor: "rgba(148, 163, 184, 0.1)",
            p: 1.5,
            borderRadius: 3,
            border: "1px solid rgba(148, 163, 184, 0.2)",
            minHeight: 70,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            flex: 1,
          }}
        >
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{ mb: 0.5 }}
          >
            <Box
              sx={{
                width: 12,
                height: 12,
                backgroundColor: "rgba(148, 163, 184, 0.3)",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <InfoOutlined
                sx={{ fontSize: 8, color: "rgba(148, 163, 184, 0.8)" }}
              />
            </Box>
            <Typography
              variant="caption"
              sx={{
                fontSize: "0.75rem",
                color: "rgba(148, 163, 184, 0.8)",
                fontWeight: 500,
              }}
            >
              План
            </Typography>
          </Stack>
          <Typography
            variant="body2"
            sx={{
              fontSize: "0.875rem",
              fontWeight: 600,
              color: "rgba(148, 163, 184, 0.9)",
              wordBreak: "break-word",
            }}
          >
            {isLoading ? (
              <Skeleton
                variant="rectangular"
                width={48}
                height={16}
                sx={{ bgcolor: "rgba(148, 163, 184, 0.2)" }}
              />
            ) : (
              currentPlan
            )}
          </Typography>
        </Box>

        {/* Minutes Badge */}
        <Box
          sx={{
            backgroundColor: "rgba(148, 163, 184, 0.1)",
            p: 1.5,
            borderRadius: 3,
            border: "1px solid rgba(148, 163, 184, 0.2)",
            minHeight: 70,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            flex: 1,
          }}
        >
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{ mb: 0.5 }}
          >
            <Box
              sx={{
                width: 12,
                height: 12,
                backgroundColor: "rgba(148, 163, 184, 0.3)",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <AccessTimeOutlined
                sx={{ fontSize: 8, color: "rgba(148, 163, 184, 0.8)" }}
              />
            </Box>
            <Typography
              variant="caption"
              sx={{
                fontSize: "0.75rem",
                color: "rgba(148, 163, 184, 0.8)",
                fontWeight: 500,
              }}
            >
              Минуты
            </Typography>
          </Stack>
          <Typography
            variant="body2"
            sx={{
              fontSize: "0.875rem",
              fontWeight: 600,
              color: "rgba(148, 163, 184, 0.9)",
              wordBreak: "break-word",
            }}
          >
            {isLoading ? (
              <Skeleton
                variant="rectangular"
                width={64}
                height={16}
                sx={{ bgcolor: "rgba(148, 163, 184, 0.2)" }}
              />
            ) : (
              remainingMinutes.toLocaleString()
            )}
          </Typography>
        </Box>
      </Stack>
    </Box>
  );
};

export default UserProfileCard;
