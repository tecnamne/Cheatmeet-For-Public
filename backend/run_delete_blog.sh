#!/bin/bash
# Запуск delete_all_blog_posts.py с переменными окружения

cd "$(dirname "$0")"

# Загружаем переменные окружения из .env, пропуская строки с ошибками
if [ -f .env ]; then
    export $(grep -v '^#' .env | grep -v '<' | grep '=' | xargs)
fi

# Активируем виртуальное окружение
source env/bin/activate

# Запускаем скрипт удаления
python delete_all_blog_posts.py
