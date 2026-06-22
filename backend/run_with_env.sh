#!/bin/bash

# Универсальный скрипт для запуска Python скриптов с загрузкой .env
# Использование: bash run_with_env.sh script_name.py

if [ -z "$1" ]; then
    echo "❌ Укажите Python скрипт для запуска"
    echo "Использование: bash run_with_env.sh script_name.py"
    exit 1
fi

if [ ! -f "$1" ]; then
    echo "❌ Файл $1 не найден"
    exit 1
fi

if [ ! -f ".env" ]; then
    echo "❌ Файл .env не найден!"
    exit 1
fi

# Загружаем переменные окружения
export $(cat .env | grep -v '^#' | xargs)

# Запускаем скрипт
python "$1"
