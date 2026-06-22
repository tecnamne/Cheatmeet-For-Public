-- Скрипт для обновления всех существующих пользователей с profile_tariff = 'free' на 'Pro'
-- Выполняется один раз для миграции существующих данных

BEGIN;

-- Показать статистику до обновления
SELECT 
    profile_tariff, 
    COUNT(*) as count 
FROM users 
GROUP BY profile_tariff;

-- Обновить всех пользователей с 'free' на 'Pro'
UPDATE users 
SET 
    profile_tariff = 'Pro',
    updated_at = CURRENT_TIMESTAMP
WHERE profile_tariff = 'free';

-- Показать количество обновленных записей
SELECT 
    'Updated records' as operation, 
    ROW_COUNT() as count;

-- Показать статистику после обновления
SELECT 
    profile_tariff, 
    COUNT(*) as count 
FROM users 
GROUP BY profile_tariff;

COMMIT;

-- Подтверждение успешного обновления
SELECT 'Migration completed successfully' as status;
