import React, { useState } from "react";
import { Box, Stack, Typography, Collapse, IconButton } from "@mui/material";
import { LightbulbOutlined, ExpandMore } from "@mui/icons-material";
import { trackEvent } from "@/lib/analytics";

interface CandidateQuestion {
  question: string;
  answer?: string;
}

interface CandidateAnswersSectionProps {
  questions: CandidateQuestion[];
}

const CandidateAnswersSection: React.FC<CandidateAnswersSectionProps> = ({
  questions,
}) => {
  const [expandedAnswers, setExpandedAnswers] = useState<Set<number>>(
    new Set(),
  );

  const toggleAnswer = (index: number) => {
    const newExpanded = new Set(expandedAnswers);
    const willExpand = !newExpanded.has(index);

    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedAnswers(newExpanded);

    trackEvent(
      willExpand
        ? "dash_my_interview_answer_opened"
        : "dash_my_interview_answer_closed",
    );
  };

  if (!questions || questions.length === 0) {
    return null;
  }

  return (
    <Box
      sx={{
        backgroundColor: "var(--color-brand-card)",
        border: "1px solid var(--color-border-muted)",
        borderRadius: "16px",
        p: 2.5,
      }}
    >
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }}>
        <Box
          sx={{
            width: 40,
            height: 40,
            backgroundColor: "var(--color-surface-ghost)",
            border: "1px solid var(--color-border-muted)",
            borderRadius: "10px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--color-brand-primary)",
          }}
        >
          <LightbulbOutlined />
        </Box>
        <Box>
          <Typography
            sx={{
              color: "var(--foreground)",
              fontWeight: 600,
              fontSize: "1.125rem",
            }}
          >
            Подготовка ответов
          </Typography>
          <Typography
            sx={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}
          >
            Рекомендуемые ответы на возможные вопросы ({questions.length})
          </Typography>
        </Box>
      </Stack>

      <Stack spacing={1.5}>
        {questions.map((item, index) => {
          const isExpanded = expandedAnswers.has(index);
          return (
            <Box
              key={index}
              sx={{
                backgroundColor: isExpanded
                  ? "rgba(148, 163, 184, 0.08)"
                  : "rgba(148, 163, 184, 0.03)",
                border: "1px solid",
                borderColor: isExpanded
                  ? "rgba(148, 163, 184, 0.2)"
                  : "var(--color-border-muted)",
                borderRadius: "12px",
                transition: "all 0.2s ease",
                "&:hover": {
                  borderColor: "rgba(148, 163, 184, 0.3)",
                  backgroundColor: "rgba(148, 163, 184, 0.05)",
                },
              }}
            >
              <Box
                onClick={() => toggleAnswer(index)}
                sx={{
                  p: 2,
                  cursor: "pointer",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  userSelect: "none",
                }}
              >
                <Typography
                  sx={{
                    color: "var(--foreground)",
                    fontSize: "0.9375rem",
                    pr: 2,
                  }}
                >
                  {index + 1}. {item.question}
                </Typography>
                <IconButton
                  size="small"
                  sx={{
                    color: "var(--color-text-muted)",
                    transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                    transition: "transform 0.2s ease",
                  }}
                >
                  <ExpandMore fontSize="small" />
                </IconButton>
              </Box>

              <Collapse in={isExpanded}>
                {item.answer && (
                  <Box
                    sx={{
                      px: 2,
                      pb: 2,
                      pt: 0.5,
                      borderTop: "1px solid var(--color-border-muted)",
                    }}
                  >
                    <Typography
                      sx={{
                        color: "var(--color-text-muted)",
                        fontSize: "0.75rem",
                        mb: 0.5,
                        fontWeight: 600,
                      }}
                    >
                      Рекомендуемый ответ:
                    </Typography>
                    <Typography
                      sx={{
                        color: "var(--foreground)",
                        fontSize: "0.875rem",
                        whiteSpace: "pre-wrap",
                        lineHeight: 1.6,
                      }}
                    >
                      {item.answer}
                    </Typography>
                  </Box>
                )}
              </Collapse>
            </Box>
          );
        })}
      </Stack>
    </Box>
  );
};

export default CandidateAnswersSection;
