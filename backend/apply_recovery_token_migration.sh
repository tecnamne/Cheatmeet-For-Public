#!/bin/bash

# Скрипт для применения миграции recovery_token
# Использование: bash apply_recovery_token_migration.sh

echo "🚀 Применение миграции recovery_token..."

# Загружаем переменные окружения из .env
if [ ! -f ".env" ]; then
    echo "❌ Файл .env не найден!"
    exit 1
fi

export $(cat .env | grep -v '^#' | xargs)

# Проверяем наличие SQL файла
if [ ! -f "add_recovery_token_migration.sql" ]; then
    echo "❌ Файл add_recovery_token_migration.sql не найден!"
    exit 1
fi

# Применяем миграцию
echo "📊 Применяем SQL миграцию..."
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f add_recovery_token_migration.sql

if [ $? -eq 0 ]; then
    echo "✅ Миграция успешно применена!"
    echo ""
    echo "Проверяем результат..."
    PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "\d users" | grep recovery_token
    
    if [ $? -eq 0 ]; then
        echo ""
        echo "✅ Поле recovery_token добавлено в таблицу users"
        echo "🎉 Миграция завершена успешно!"
    else
        echo "⚠️  Не удалось проверить наличие поля recovery_token"
    fi
else
    echo "❌ Ошибка при применении миграции"
    exit 1
fi
