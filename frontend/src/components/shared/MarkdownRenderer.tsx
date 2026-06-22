/**
 * Markdown рендерер для отображения форматированного текста
 * 
 * Используется для отображения транскриптов интервью и других текстовых данных
 */

import React from 'react';
import { Box } from '@mui/material';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

/**
 * Простой рендерер markdown с базовым форматированием
 * Для полноценного markdown можно установить react-markdown
 */
const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, className }) => {
  // Базовая обработка переносов строк и форматирования
  const formattedContent = content
    .split('\n')
    .map((line, index) => {
      // Заголовки
      if (line.startsWith('### ')) {
        return (
          <Box key={index} component="h3" sx={{ mt: 2, mb: 1, fontSize: '1.2rem', fontWeight: 600 }}>
            {line.replace('### ', '')}
          </Box>
        );
      }
      if (line.startsWith('## ')) {
        return (
          <Box key={index} component="h2" sx={{ mt: 2, mb: 1, fontSize: '1.4rem', fontWeight: 600 }}>
            {line.replace('## ', '')}
          </Box>
        );
      }
      if (line.startsWith('# ')) {
        return (
          <Box key={index} component="h1" sx={{ mt: 2, mb: 1, fontSize: '1.6rem', fontWeight: 600 }}>
            {line.replace('# ', '')}
          </Box>
        );
      }

      // Жирный текст **text**
      let processedLine = line.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      
      // Курсив *text*
      processedLine = processedLine.replace(/\*(.+?)\*/g, '<em>$1</em>');
      
      // Код `code`
      processedLine = processedLine.replace(/`(.+?)`/g, '<code style="background: rgba(255,255,255,0.1); padding: 2px 6px; border-radius: 4px; font-family: monospace;">$1</code>');

      // Пустая строка
      if (line.trim() === '') {
        return <Box key={index} sx={{ height: '0.5rem' }} />;
      }

      // Обычная строка
      return (
        <Box
          key={index}
          component="p"
          sx={{ mb: 1, lineHeight: 1.6 }}
          dangerouslySetInnerHTML={{ __html: processedLine }}
        />
      );
    });

  return (
    <Box className={className} sx={{ '& code': { whiteSpace: 'pre-wrap' } }}>
      {formattedContent}
    </Box>
  );
};

export default MarkdownRenderer;
