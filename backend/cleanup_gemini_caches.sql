-- Очистка всех старых Gemini cache ID из сессий
-- Это решит проблему HTTP 403 ошибок при проверке недействительных кешей

UPDATE sessions 
SET gemini_cache_id = NULL 
WHERE gemini_cache_id IS NOT NULL;

-- Посмотреть сколько было обновлено
SELECT COUNT(*) as cleared_caches FROM sessions WHERE gemini_cache_id IS NULL;
