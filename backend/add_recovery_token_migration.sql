-- Миграция для добавления поля recovery_token в таблицу users
-- Дата: 2025-10-10
-- Описание: Добавление безопасного токена для восстановления удалённых аккаунтов

-- Добавляем поле recovery_token (nullable, unique)
ALTER TABLE users ADD COLUMN IF NOT EXISTS recovery_token VARCHAR(255);

-- Создаём уникальный индекс для recovery_token
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_recovery_token ON users(recovery_token) WHERE recovery_token IS NOT NULL;

-- Комментарий к полю
COMMENT ON COLUMN users.recovery_token IS 'Уникальный токен для восстановления удалённого аккаунта (вместо использования email в URL)';
