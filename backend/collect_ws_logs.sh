#!/bin/bash
# Скрипт для сбора детальных логов WebSocket сессий

DATE=$(date +%Y%m%d_%H%M%S)
OUTPUT_DIR="/tmp/ws_logs_${DATE}"
ARCHIVE="${OUTPUT_DIR}.tar.gz"

echo "🔍 Сбор логов WebSocket сессий..."
echo "================================"
echo ""

# Создаем временную директорию
mkdir -p "$OUTPUT_DIR"

# 1. Собираем websocket_debug.log
if [ -f ~/ai-interview-copilot-backend/logs/websocket_debug.log ]; then
    echo "📝 Копирование websocket_debug.log..."
    tail -2000 ~/ai-interview-copilot-backend/logs/websocket_debug.log > "$OUTPUT_DIR/websocket_debug.log"
    echo "   Собрано строк: $(wc -l < $OUTPUT_DIR/websocket_debug.log)"
fi

# 2. Собираем основной app.log (только WebSocket/Deepgram записи)
if [ -f ~/ai-interview-copilot-backend/logs/app.log ]; then
    echo "📝 Фильтрация app.log (WebSocket/Deepgram)..."
    grep -i -E "websocket|deepgram|transcription" ~/ai-interview-copilot-backend/logs/app.log | tail -1000 > "$OUTPUT_DIR/app_filtered.log"
    echo "   Собрано строк: $(wc -l < $OUTPUT_DIR/app_filtered.log)"
fi

# 3. Собираем ошибки
echo "📝 Сбор ошибок..."
grep -i "error\|warning\|exception" ~/ai-interview-copilot-backend/logs/app.log | tail -200 > "$OUTPUT_DIR/errors.log"
echo "   Собрано ошибок: $(wc -l < $OUTPUT_DIR/errors.log)"

# 4. Статистика по сессиям
echo "📝 Анализ сессий..."
echo "=== Статистика сессий ===" > "$OUTPUT_DIR/stats.txt"
echo "" >> "$OUTPUT_DIR/stats.txt"

echo "Подключения к Deepgram:" >> "$OUTPUT_DIR/stats.txt"
grep -c "Успешно подключены к Deepgram" ~/ai-interview-copilot-backend/logs/app.log >> "$OUTPUT_DIR/stats.txt"

echo "" >> "$OUTPUT_DIR/stats.txt"
echo "Отключения от Deepgram:" >> "$OUTPUT_DIR/stats.txt"
grep -c "Отключение от Deepgram" ~/ai-interview-copilot-backend/logs/app.log >> "$OUTPUT_DIR/stats.txt"

echo "" >> "$OUTPUT_DIR/stats.txt"
echo "Попытки переподключения:" >> "$OUTPUT_DIR/stats.txt"
grep -c "Переподключение к Deepgram" ~/ai-interview-copilot-backend/logs/app.log >> "$OUTPUT_DIR/stats.txt"

echo "" >> "$OUTPUT_DIR/stats.txt"
echo "Ошибки Deepgram:" >> "$OUTPUT_DIR/stats.txt"
grep -c "Ошибка.*Deepgram" ~/ai-interview-copilot-backend/logs/app.log >> "$OUTPUT_DIR/stats.txt"

# 5. Последние активные сессии
echo "📝 Последние сессии..."
echo "=== Последние 10 сессий ===" > "$OUTPUT_DIR/recent_sessions.txt"
grep "Transcription WebSocket established" ~/ai-interview-copilot-backend/logs/app.log | tail -10 >> "$OUTPUT_DIR/recent_sessions.txt"

# 6. Информация о системе
echo "📝 Информация о системе..."
echo "=== Информация о системе ===" > "$OUTPUT_DIR/system_info.txt"
echo "Дата сбора: $(date)" >> "$OUTPUT_DIR/system_info.txt"
echo "Hostname: $(hostname)" >> "$OUTPUT_DIR/system_info.txt"
echo "Uptime: $(uptime)" >> "$OUTPUT_DIR/system_info.txt"
echo "" >> "$OUTPUT_DIR/system_info.txt"
echo "Размеры логов:" >> "$OUTPUT_DIR/system_info.txt"
ls -lh ~/ai-interview-copilot-backend/logs/ >> "$OUTPUT_DIR/system_info.txt"

# 7. Создаем README
cat > "$OUTPUT_DIR/README.txt" << EOF
Логи WebSocket сессий ai-interview-copilot-backend
======================================

Дата сбора: $DATE

Файлы:
- websocket_debug.log: Детальные DEBUG логи WebSocket (последние 2000 строк)
- app_filtered.log: Фильтрованные записи из app.log (последние 1000 строк)
- errors.log: Ошибки и предупреждения (последние 200)
- stats.txt: Статистика по сессиям
- recent_sessions.txt: Последние 10 сессий
- system_info.txt: Информация о системе

Как искать проблемы:
1. Смотрите errors.log для явных ошибок
2. Ищите "Переподключение" в websocket_debug.log
3. Проверьте stats.txt для общей картины
4. Сравните количество подключений и отключений

Ключевые паттерны:
- "Успешно подключены к Deepgram" - успешное подключение
- "Переподключение к Deepgram" - попытка восстановить соединение
- "Ошибка подключения к Deepgram" - не удалось подключиться
- "WebSocket in DISCONNECTED state" - клиент закрыл соединение
- "Heartbeat timeout" - потеря связи с клиентом
EOF

# 8. Создаем архив
echo ""
echo "📦 Создание архива..."
cd /tmp
tar -czf "$ARCHIVE" "$(basename $OUTPUT_DIR)"

# Удаляем временную директорию
rm -rf "$OUTPUT_DIR"

echo ""
echo "✅ Готово!"
echo "================================"
echo "Архив: $ARCHIVE"
echo "Размер: $(du -h $ARCHIVE | cut -f1)"
echo ""
echo "Команды для просмотра:"
echo "  tar -xzf $ARCHIVE"
echo "  cat $(basename $OUTPUT_DIR)/README.txt"
echo ""
echo "Отправить архив:"
echo "  scp $ARCHIVE ваш_компьютер:/путь/"
echo ""
echo "Или просмотреть содержимое:"
echo "  tar -tzf $ARCHIVE"
echo "  tar -xzOf $ARCHIVE $(basename $OUTPUT_DIR)/stats.txt"
echo ""
