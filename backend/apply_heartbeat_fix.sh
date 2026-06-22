#!/bin/bash
# Скрипт для применения исправления Heartbeat таймаутов

echo "🔧 Применение исправления Heartbeat Monitor..."
echo "=============================================="
echo ""

# Проверяем, что мы на сервере
if [ ! -f ~/ai-interview-copilot-backend/app/ws_security/heartbeat_monitor.py ]; then
    echo "❌ Ошибка: файл heartbeat_monitor.py не найден"
    echo "   Убедитесь, что вы в директории ~/ai-interview-copilot-backend"
    exit 1
fi

# Создаем backup
BACKUP_FILE=~/ai-interview-copilot-backend/app/ws_security/heartbeat_monitor.py.backup_$(date +%Y%m%d_%H%M%S)
echo "📦 Создание backup..."
cp ~/ai-interview-copilot-backend/app/ws_security/heartbeat_monitor.py "$BACKUP_FILE"
echo "   Backup сохранен: $BACKUP_FILE"
echo ""

# Проверяем текущие значения
echo "📊 Текущие настройки:"
grep "PONG_TIMEOUT\|MAX_MISSED_PONGS" ~/ai-interview-copilot-backend/app/ws_security/heartbeat_monitor.py | grep "=" | head -2
echo ""

# Применяем изменения (файл уже изменен локально, нужно загрузить на сервер)
echo "⚠️  ВНИМАНИЕ:"
echo "   Файл heartbeat_monitor.py уже изменен локально"
echo "   Загрузите его на сервер одним из способов:"
echo ""
echo "   1. Через SCP:"
echo "      scp app/ws_security/heartbeat_monitor.py rus-eve-spb:~/ai-interview-copilot-backend/app/ws_security/"
echo ""
echo "   2. Через Git:"
echo "      git add app/ws_security/heartbeat_monitor.py"
echo "      git commit -m 'Fix: Increase heartbeat timeouts'"
echo "      git push"
echo "      # На сервере:"
echo "      git pull"
echo ""

# Перезапускаем сервис
read -p "Перезапустить сервис сейчас? (y/n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo ""
    echo "🔄 Перезапуск ai-interview-copilot-backend..."
    sudo systemctl restart ai-interview-copilot-backend
    
    echo ""
    echo "⏳ Ожидание запуска (5 секунд)..."
    sleep 5
    
    echo ""
    echo "📊 Статус сервиса:"
    sudo systemctl status ai-interview-copilot-backend --no-pager | head -15
    
    echo ""
    echo "📝 Последние строки лога:"
    tail -10 ~/ai-interview-copilot-backend/logs/app.log
    
    echo ""
    echo "✅ Готово!"
    echo ""
    echo "🔍 Для мониторинга выполните:"
    echo "   tail -f ~/ai-interview-copilot-backend/logs/app.log"
else
    echo ""
    echo "⏸️  Перезапуск отложен"
    echo "   Для ручного перезапуска:"
    echo "   sudo systemctl restart ai-interview-copilot-backend"
fi

echo ""
echo "📈 Для проверки результата через 1-2 часа:"
echo "   cd ~/ai-interview-copilot-backend"
echo "   ./collect_ws_logs.sh"
echo "   ./view_logs.sh /tmp/ws_logs_*.tar.gz"
echo ""
echo "   Проверьте количество 'Max missed pongs reached'"
echo "   До исправления: 8+"
echo "   После исправления: 0-2"
echo ""
