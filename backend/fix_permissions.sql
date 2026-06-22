-- Скрипт для исправления прав доступа к базе данных
-- Запустите этот скрипт как суперпользователь PostgreSQL

-- ЗАМЕНИТЕ ЭТИ ЗНАЧЕНИЯ НА ВАШИ:
-- your_database_name - имя вашей базы данных
-- your_user_name - имя пользователя базы данных

-- Предоставляем полные права на базу данных
GRANT ALL PRIVILEGES ON DATABASE your_database_name TO your_user_name;

-- Подключаемся к базе данных (выполните вручную: \c your_database_name)

-- Предоставляем права на схему
GRANT ALL ON SCHEMA public TO your_user_name;
GRANT USAGE ON SCHEMA public TO your_user_name;

-- Права на все существующие таблицы
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO your_user_name;

-- Права на все последовательности
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO your_user_name;

-- Права на функции
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO your_user_name;

-- Права по умолчанию для новых объектов
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO your_user_name;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO your_user_name;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO your_user_name;

-- Специально для alembic_version если она существует
DO $$
BEGIN
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'alembic_version') THEN
        EXECUTE 'GRANT ALL PRIVILEGES ON TABLE alembic_version TO your_user_name';
        RAISE NOTICE 'Права на alembic_version предоставлены';
    ELSE
        RAISE NOTICE 'Таблица alembic_version не существует';
    END IF;
END $$;

-- Показать текущие права пользователя
SELECT 
    grantee, 
    table_schema, 
    table_name, 
    privilege_type 
FROM information_schema.table_privileges 
WHERE grantee = 'your_user_name';