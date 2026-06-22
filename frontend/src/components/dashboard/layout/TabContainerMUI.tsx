/**
 * TabContainerMUI - Контейнер для контента табов дашборда с MUI7
 *
 * Обеспечивает единообразное оформление всех табов дашборда.
 *
 * @example
 * <TabContainerMUI>
 *   <ProfileContent />
 * </TabContainerMUI>
 */

import React from "react";
import { Box } from "@mui/material";

interface TabContainerMUIProps {
  children: React.ReactNode;
}

const TabContainerMUI: React.FC<TabContainerMUIProps> = ({ children }) => {
  return (
    <Box
      component="main"
      sx={{
        flex: 1,
        minHeight: "100vh",
        transition: "all 0.3s ease-in-out",
        position: "relative",
        zIndex: "auto",
      }}
    >
      <Box
        sx={{
          pt: 3,
          px: 3,
        }}
      >
        {children}
      </Box>
    </Box>
  );
};

export default TabContainerMUI;
