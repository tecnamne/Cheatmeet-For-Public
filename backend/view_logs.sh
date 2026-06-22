#!/bin/bash
# Скрипт для быстрого просмотра собранных логов

if [ -z "$1" ]; then
    echo "Использование: ./view_logs.sh <путь_к_архиву>"
    echo ""
    echo "Доступные архивы:"
    ls -lht /tmp/ws_logs_*.tar.gz 2>/dev/null | head -5
    exit 1
fi

ARCHIVE="$1"
DIR_NAME=$(tar -tzf "$ARCHIVE" | head -1 | cut -f1 -d"/")

echo "📊 Статистика сессий:"
echo "===================="
tar -xzOf "$ARCHIVE" "$DIR_NAME/stats.txt"

echo ""
echo "📝 Последние сессии:"
echo "===================="
tar -xzOf "$ARCHIVE" "$DIR_NAME/recent_sessions.txt"

echo ""
echo "❌ Топ-10 ошибок:"
echo "================"
tar -xzOf "$ARCHIVE" "$DIR_NAME/errors.log" | head -10

echo ""
echo "💻 Системная информация:"
echo "======================="
tar -xzOf "$ARCHIVE" "$DIR_NAME/system_info.txt"

echo ""
echo "📦 Все файлы в архиве:"
echo "===================="
tar -tzf "$ARCHIVE"

echo ""
echo "Для распаковки всего архива:"
echo "  tar -xzf $ARCHIVE"
