/**
 * Секция способов оплаты (MUI7)
 *
 * @example
 * <PaymentMethodsMUI />
 */

import { Box, Container, Typography, Stack, Chip } from "@mui/material";
import { Security } from "@mui/icons-material";

interface PaymentMethod {
  id: string;
  name: string;
  shortName: string;
  gradient: string;
}

const paymentMethods: PaymentMethod[] = [
  {
    id: "mir",
    name: "МИР",
    shortName: "МИР",
    gradient: "linear-gradient(135deg, rgb(74, 222, 128), rgb(59, 130, 246))",
  },
  {
    id: "sbp",
    name: "СБП",
    shortName: "СБП",
    gradient: "linear-gradient(135deg, rgb(168, 85, 247), rgb(236, 72, 153))",
  },
  {
    id: "mastercard",
    name: "Mastercard",
    shortName: "MC",
    gradient: "linear-gradient(135deg, rgb(239, 68, 68), rgb(251, 146, 60))",
  },
  {
    id: "visa",
    name: "Visa",
    shortName: "V",
    gradient: "linear-gradient(135deg, rgb(37, 99, 235), rgb(30, 64, 175))",
  },
];

export default function PaymentMethodsMUI() {
  return (
    <Box
      component="section"
      sx={{
        px: { xs: 2, sm: 3, lg: 4 },
        mb: 8,
      }}
    >
      <Container maxWidth="md">
        <Box
          sx={{
            background:
              "linear-gradient(135deg, var(--color-brand-card) 0%, rgba(14, 14, 17, 0.95) 100%)",
            backdropFilter: "blur(8px)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "16px",
            p: 4,
            textAlign: "center",
          }}
        >
          <Typography
            variant="h4"
            sx={{
              fontWeight: 700,
              color: "white",
              mb: 2,
            }}
          >
            Способы оплаты
          </Typography>
          <Typography
            variant="body1"
            sx={{
              color: "rgb(203, 213, 225)",
              mb: 4,
            }}
          >
            Мы принимаем все популярные способы оплаты
          </Typography>

          <Stack
            direction="row"
            spacing={2}
            sx={{
              flexWrap: "wrap",
              justifyContent: "center",
              gap: 2,
            }}
          >
            {paymentMethods.map((method) => (
              <Chip
                key={method.id}
                label={
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Box
                      sx={{
                        width: 32,
                        height: 24,
                        background: method.gradient,
                        borderRadius: "4px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Typography
                        sx={{
                          color: "white",
                          fontSize: "0.65rem",
                          fontWeight: 700,
                        }}
                      >
                        {method.shortName}
                      </Typography>
                    </Box>
                    <Typography
                      sx={{
                        color: "rgb(203, 213, 225)",
                        fontSize: "0.875rem",
                      }}
                    >
                      {method.name}
                    </Typography>
                  </Stack>
                }
                sx={{
                  backgroundColor: "rgba(100, 116, 139, 0.3)",
                  px: 2,
                  py: 1,
                  borderRadius: "8px",
                  "& .MuiChip-label": {
                    p: 0,
                  },
                }}
              />
            ))}
          </Stack>

          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            justifyContent="center"
            sx={{ mt: 3 }}
          >
            <Security sx={{ fontSize: 16, color: "rgb(148, 163, 184)" }} />
            <Typography
              variant="body2"
              sx={{
                color: "rgb(148, 163, 184)",
                fontSize: "0.875rem",
              }}
            >
              Все платежи защищены SSL-шифрованием
            </Typography>
          </Stack>
        </Box>
      </Container>
    </Box>
  );
}
