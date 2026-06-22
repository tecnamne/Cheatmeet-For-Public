/**
 * MyInterviewsContentMUI - Обёртка для контента "Мои собеседования" с MUI7
 *
 * Оборачивает существующий MyInterviewsContent в MUI контейнеры.
 *
 * @example
 * <MyInterviewsContentMUI onProjectSelect={handleProjectSelect} />
 */

import React from "react";
import { Box } from "@mui/material";
import MyInterviewsContent from "./MyInterviewsContent";

interface MyInterviewsContentMUIProps {
  onProjectSelect?: (projectId: string | null) => void;
}

const MyInterviewsContentMUI: React.FC<MyInterviewsContentMUIProps> = ({
  onProjectSelect,
}) => {
  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <MyInterviewsContent onProjectSelect={onProjectSelect} />
    </Box>
  );
};

export default MyInterviewsContentMUI;
