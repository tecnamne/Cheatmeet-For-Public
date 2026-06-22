import React, { useCallback, useState } from "react";
import { IconButton, Menu, MenuItem, ListItemIcon } from "@mui/material";
import { MoreVert, LockOutlined, DeleteOutline } from "@mui/icons-material";
import { useAnalytics } from "@/hooks/useAnalytics";

interface KebabMenuProps {
  onChangePassword: () => void;
  // onChangeEmail: () => void // Временно отключена смена email
  onDeleteAccount: () => void;
}

const KebabMenu: React.FC<KebabMenuProps> = ({
  onChangePassword,
  /* onChangeEmail, */ onDeleteAccount,
}) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const { track } = useAnalytics();
  const isOpen = Boolean(anchorEl);

  const handleMenuOpen = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      setAnchorEl(event.currentTarget);
      track("dash_profile_kebab_opened", {
        section: "profile_block",
      });
    },
    [track],
  );

  const handleMenuClose = useCallback(() => {
    setAnchorEl(null);
  }, []);

  const handleChangePassword = useCallback(() => {
    track("dash_profile_password_change_clicked", {
      section: "profile_block",
    });
    onChangePassword();
    setAnchorEl(null);
  }, [onChangePassword, track]);

  // Временно отключена смена email - возможно вернемся в будущем
  // const handleChangeEmail = () => {
  //   onChangeEmail()
  //   setIsOpen(false)
  // }

  const handleDeleteAccount = useCallback(() => {
    track("dash_profile_account_delete_clicked", {
      section: "profile_block",
    });
    onDeleteAccount();
    setAnchorEl(null);
  }, [onDeleteAccount, track]);

  return (
    <>
      <IconButton
        id="profile-kebab-button"
        onClick={handleMenuOpen}
        aria-controls={isOpen ? "profile-kebab-menu" : undefined}
        aria-haspopup="true"
        aria-expanded={isOpen ? "true" : undefined}
        sx={{
          width: 36,
          height: 36,
          borderRadius: 2,
          color: "var(--color-text-muted)",
          backgroundColor: "var(--color-brand-input)",
          border: "1px solid var(--color-border-muted)",
          "&:hover": {
            backgroundColor: "var(--color-surface-ghost-strong)",
            color: "var(--foreground)",
          },
        }}
        title="Настройки профиля"
      >
        <MoreVert fontSize="small" />
      </IconButton>
      <Menu
        id="profile-kebab-menu"
        anchorEl={anchorEl}
        open={isOpen}
        onClose={handleMenuClose}
        MenuListProps={{
          "aria-labelledby": "profile-kebab-button",
        }}
        PaperProps={{
          sx: {
            mt: 1,
            minWidth: 220,
            backgroundColor: "var(--color-brand-card)",
            border: "1px solid var(--color-border-muted)",
            borderRadius: 2,
            boxShadow: "0 12px 24px var(--color-black-50)",
          },
        }}
      >
        <MenuItem
          onClick={handleChangePassword}
          sx={{
            px: 2,
            py: 1.25,
            color: "var(--foreground)",
            "&:hover": {
              backgroundColor: "var(--color-surface-ghost-strong)",
            },
          }}
        >
          <ListItemIcon sx={{ minWidth: 32, color: "var(--color-text-muted)" }}>
            <LockOutlined fontSize="small" />
          </ListItemIcon>
          Смена пароля
        </MenuItem>
        <MenuItem
          onClick={handleDeleteAccount}
          sx={{
            px: 2,
            py: 1.25,
            color: "var(--color-text-error)",
            "&:hover": {
              backgroundColor: "var(--color-surface-error)",
              color: "var(--color-text-error-hover)",
            },
          }}
        >
          <ListItemIcon
            sx={{ minWidth: 32, color: "var(--color-text-error)" }}
          >
            <DeleteOutline fontSize="small" />
          </ListItemIcon>
          Удаление аккаунта
        </MenuItem>
      </Menu>
    </>
  );
};

export default KebabMenu;
