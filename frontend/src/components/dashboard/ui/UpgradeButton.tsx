import React from "react";
import Link from "next/link";
import { Button } from "@mui/material";
import { BoltOutlined } from "@mui/icons-material";

interface UpgradeButtonProps {
  plan?: string;
}

const UpgradeButton: React.FC<UpgradeButtonProps> = ({ plan }) => {
  // Не показываем кнопку для пользователей с планом Pro
  if (plan === "Pro" || plan === "pro" || plan === "PRO") {
    return null;
  }

  return (
    <Link href="/upgrade" style={{ textDecoration: "none" }}>
      <Button
        fullWidth
        sx={{
          background:
            "linear-gradient(90deg, var(--color-brand-primary), color-mix(in srgb, var(--color-brand-primary) 70%, var(--foreground)))",
          color: "white",
          px: 2,
          py: 1.5,
          borderRadius: 2,
          fontSize: "0.875rem",
          fontWeight: 600,
          textTransform: "none",
          boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.3)",
          "&:hover": {
            background:
              "linear-gradient(90deg, var(--color-brand-primary), color-mix(in srgb, var(--color-brand-primary) 70%, var(--foreground)))",
            opacity: 0.9,
          },
        }}
        startIcon={<BoltOutlined sx={{ fontSize: 16 }} />}
      >
        Перейти на Pro
      </Button>
    </Link>
  );
};

export default UpgradeButton;
