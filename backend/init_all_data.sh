#!/bin/bash

# Скрипт для инициализации всех данных на сервере
# Запускайте на сервере: bash init_all_data.sh

echo "🚀 Начало инициализации данных AI Interview Copilot..."
echo ""

# Проверяем наличие .env файла
if [ ! -f ".env" ]; then
    echo "❌ Файл .env не найден!"
    echo "Создайте файл .env с необходимыми переменными окружения"
    exit 1
fi

# Загружаем переменные окружения из .env
echo "📋 Загрузка переменных окружения из .env..."
export $(cat .env | grep -v '^#' | xargs)

# Активируем виртуальное окружение (если нужно)
if [ -d "env" ]; then
    echo "📦 Активация виртуального окружения..."
    source env/bin/activate
fi

# Инициализация тарифов
echo ""
echo "💰 Инициализация тарифов..."
python init_tariffs.py
if [ $? -eq 0 ]; then
    echo "✅ Тарифы успешно инициализированы"
else
    echo "❌ Ошибка при инициализации тарифов"
    exit 1
fi

# Инициализация контента блога
echo ""
echo "📝 Инициализация контента блога..."
python init_blog_content.py
if [ $? -eq 0 ]; then
    echo "✅ Контент блога успешно инициализирован"
else
    echo "❌ Ошибка при инициализации контента блога"
    exit 1
fi

# Инициализация поля low_minutes (если нужно)
echo ""
echo "⏱️  Инициализация поля low_minutes..."
python init_low_minutes_field.py
if [ $? -eq 0 ]; then
    echo "✅ Поле low_minutes успешно инициализировано"
else
    echo "⚠️  Предупреждение при инициализации поля low_minutes (возможно, уже выполнено)"
fi

echo ""
echo "🎉 Инициализация данных завершена!"
echo ""
echo "Проверьте результаты:"
echo "  • Тарифы: https://interview-copilot.example.com/upgrade"
echo "  • Блог: https://interview-copilot.example.com/blog"
