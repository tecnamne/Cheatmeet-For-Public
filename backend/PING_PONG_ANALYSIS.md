# Анализ механизма Ping/Pong в WebSocket соединениях

## 🔍 Как это работает сейчас

### Backend (Сервер)

#### 1. HeartbeatMonitor отправляет PING
**Файл:** `app/ws_security/heartbeat_monitor.py`

```python
# Каждые 30 секунд отправляется:
ping_message = {
    "type": "ping",
    "timestamp": time.time()
}
await self.websocket.send_text(json.dumps(ping_message))
```

**Формат:** JSON через `send_text()` - это текстовое сообщение WebSocket

#### 2. Backend ждет PONG от клиента

**Для transcription (интервьюер):**
```python
# app/websocket_transcription.py, строка 426
if message_type == "pong":
    await heartbeat_manager.on_pong_received("transcription", session_id)
    logger.debug(f"Pong received from transcription session {session_id}")
```

**Для candidate-transcription (кандидат):**
```python
# app/websocket_candidate_transcription.py, строка 431
elif message_type == "pong":
    logger.debug(f"Pong received from candidate transcription session {session_id}")
    # НЕТ вызова heartbeat_manager.on_pong_received() !!!
```

**Формат PONG от клиента должен быть:**
```json
{
    "type": "pong",
    "timestamp": <optional>
}
```

---

## ⚠️ КРИТИЧЕСКАЯ ПРОБЛЕМА НАЙДЕНА!

### В candidate_transcription НЕ регистрируется получение pong!

**Сравнение:**

| Файл | Обработка pong | Регистрация в HeartbeatManager |
|------|----------------|--------------------------------|
| `websocket_transcription.py` | ✅ Есть | ✅ `heartbeat_manager.on_pong_received()` |
| `websocket_candidate_transcription.py` | ✅ Есть | ❌ **ОТСУТСТВУЕТ!** |

**Результат:**
- Клиент кандидата **ОТПРАВЛЯЕТ** pong
- Backend **ПОЛУЧАЕТ** pong
- Но HeartbeatMonitor **НЕ УЗНАЁТ** об этом!
- HeartbeatMonitor считает, что pong не пришел
- Через 4 пропуска → соединение закрывается

---

## 🐛 Дополнительная проблема

### Candidate отвечает на ping СЕРВЕРА вместо клиента!

```python
# app/websocket_candidate_transcription.py, строка 420
if message_type == "ping":
    # Heartbeat monitor отправил ping - отвечаем pong
    pong_message = {"type": "pong", "timestamp": time.time()}
    await websocket.send_text(json.dumps(pong_message))
```

**Это неправильно!** Получается:
1. HeartbeatMonitor отправляет ping КЛИЕНТУ
2. Candidate WebSocket endpoint **САМ отвечает** pong
3. Клиент тоже может отправить pong
4. Получается путаница

**Правильно:**
- Сервер отправляет ping → Клиент отвечает pong
- Клиент отправляет ping → Сервер отвечает pong (опционально)

---

## 📊 Почему transcription работает, а candidate нет?

### Transcription (интервьюер):
```python
if message_type == "pong":
    await heartbeat_manager.on_pong_received("transcription", session_id)  # ✅
```
- Клиент отправляет pong
- Backend регистрирует в HeartbeatManager
- `self.last_pong` обновляется
- Timeout не срабатывает

### Candidate-transcription (кандидат):
```python
if message_type == "ping":
    await websocket.send_text(json.dumps({"type": "pong"}))  # Сервер отвечает сам себе
    
elif message_type == "pong":
    logger.debug(f"Pong received...")  # ❌ НЕТ регистрации!
    # ОТСУТСТВУЕТ: await heartbeat_manager.on_pong_received(...)
```
- Сервер отправляет ping
- Сервер САМ отвечает pong (бесполезно)
- Клиент тоже может ответить pong
- Но Backend НЕ регистрирует pong от клиента
- HeartbeatMonitor думает, что ответа нет
- Через 120 секунд → TIMEOUT → закрытие

---

## ✅ Решение

### Вариант 1: Исправить candidate_transcription (рекомендуется)

```python
# app/websocket_candidate_transcription.py
if message_type == "ping":
    # УБРАТЬ автоматический ответ - пусть клиент отвечает
    # await websocket.send_text(json.dumps({"type": "pong"}))  # УДАЛИТЬ
    logger.debug(f"Ping received from client for candidate session {session_id}")
    continue
    
elif message_type == "pong":
    # ДОБАВИТЬ регистрацию pong
    await heartbeat_manager.on_pong_received("candidate-transcription", session_id)  # ДОБАВИТЬ
    logger.debug(f"Pong received from candidate transcription session {session_id}")
    continue
```

### Вариант 2: Сделать candidate_transcription идентичным transcription

Полностью синхронизировать логику обработки ping/pong между двумя файлами.

---

## 🎯 Ожидаемый результат после исправления

**ДО:**
- HeartbeatMonitor не получает информацию о pong от кандидата
- Соединение закрывается через 120 секунд (4 пропуска × 30 сек)
- "Max missed pongs reached for candidate-transcription" - 20+ событий

**ПОСЛЕ:**
- HeartbeatMonitor корректно отслеживает pong от кандидата
- Соединение остается открытым пока клиент отвечает
- "Max missed pongs" только при реальных проблемах сети

---

## 📝 Требования к фронтенду

Фронтенд должен:

1. **Слушать текстовые сообщения от сервера:**
```javascript
websocket.onmessage = (event) => {
    if (typeof event.data === 'string') {
        const message = JSON.parse(event.data);
        
        if (message.type === 'ping') {
            // Отвечаем pong
            websocket.send(JSON.stringify({
                type: 'pong',
                timestamp: Date.now()
            }));
        }
    } else {
        // Бинарные данные (аудио/другое)
    }
}
```

2. **Отправлять аудио как бинарные данные:**
```javascript
websocket.send(audioBlob);  // ArrayBuffer or Blob
```

Если фронтенд НЕ отвечает на ping, то проблема на фронтенде!
