"""
WebSocket Close Codes для системы security по ТЗ.

Стандартизированные коды закрытия WebSocket соединений согласно RFC 6455 
и кастомные коды для специфических ситуаций системы безопасности.
"""

from enum import IntEnum


class WSCloseCode(IntEnum):
    """Стандартизированные WebSocket close codes для security системы"""
    
    # === RFC 6455 Стандартные коды ===
    NORMAL_CLOSURE = 1000  # Нормальное закрытие соединения
    GOING_AWAY = 1001      # Сервер перезагружается / клиент уходит со страницы
    PROTOCOL_ERROR = 1002   # Ошибка протокола WebSocket
    UNSUPPORTED_DATA = 1003 # Получены данные неподдерживаемого типа
    # 1004 зарезервирован
    NO_STATUS_RECEIVED = 1005  # Не должен отправляться по сети (клиентский код)
    ABNORMAL_CLOSURE = 1006    # Не должен отправляться по сети (клиентский код)
    INVALID_FRAME_PAYLOAD = 1007  # Невалидные данные (например, не UTF-8 в текстовом сообщении)
    POLICY_VIOLATION = 1008       # Нарушение политики (generic для auth/session/rate limit)
    MESSAGE_TOO_BIG = 1009        # Сообщение слишком большое для обработки
    MANDATORY_EXTENSION = 1010     # Клиент ожидал extension, но сервер не предоставил
    INTERNAL_ERROR = 1011          # Внутренняя ошибка сервера
    SERVICE_RESTART = 1012         # Сервис перезагружается
    TRY_AGAIN_LATER = 1013        # Временная перегрузка, попробовать позже
    BAD_GATEWAY = 1014            # WebSocket через proxy, который получил невалидный ответ от upstream
    TLS_HANDSHAKE = 1015          # Не должен отправляться по сети (клиентский код)
    
    # === Кастомные коды для WebSocket Security System (4xxx range) ===
    
    # Authentication & Session (4400-4409)
    AUTH_TOKEN_EXPIRED = 4400       # Эфемерный JWT токен истек
    AUTH_TOKEN_INVALID = 4401       # JWT токен невалидный или поврежден
    AUTH_TOKEN_USED = 4402          # JTI токен уже был использован (replay attack)
    AUTH_SESSION_INVALID = 4403     # Сессия не существует или недоступна
    AUTH_INSUFFICIENT_PERMISSIONS = 4404  # Недостаточно прав для подключения
    
    # Connection Management (4410-4419) 
    CONNECTION_LIMIT_EXCEEDED = 4410     # Превышен лимит concurrent connections
    CONNECTION_REGISTRATION_FAILED = 4411 # Ошибка регистрации соединения
    CONNECTION_ALREADY_EXISTS = 4412     # Соединение для сессии уже существует
    CONNECTION_FORCED_CLOSURE = 4413     # Принудительное закрытие (например, insufficient minutes)
    
    # Rate Limiting (4420-4429)
    RATE_LIMIT_BURST_EXCEEDED = 4420     # Превышен burst rate limit (10s окно)
    RATE_LIMIT_OVERALL_EXCEEDED = 4421   # Превышен overall rate limit (60s окно) 
    RATE_LIMIT_BYTES_EXCEEDED = 4422     # Превышен лимит байтов для transcription
    RATE_LIMIT_CHUNK_TOO_LARGE = 4423    # Размер audio chunk слишком большой
    
    # Heartbeat & Monitoring (4430-4439)
    HEARTBEAT_TIMEOUT = 4430             # Heartbeat pong не получен вовремя
    HEARTBEAT_MISSED_LIMIT = 4431        # Пропущено слишком много heartbeat pongs
    HEARTBEAT_INVALID_RESPONSE = 4432    # Получен невалидный pong ответ
    
    # Payload Validation (4440-4449)
    PAYLOAD_FRAME_TOO_LARGE = 4440       # WebSocket frame превышает максимальный размер
    PAYLOAD_JSON_TOO_LARGE = 4441        # JSON сообщение превышает максимальный размер
    PAYLOAD_JSON_INVALID = 4442          # JSON сообщение содержит невалидные данные
    PAYLOAD_AUDIO_INVALID = 4443         # Audio chunk содержит невалидные данные
    PAYLOAD_VALIDATION_FAILED = 4444     # Общая ошибка валидации payload
    
    # Business Logic (4450-4459)
    INSUFFICIENT_MINUTES = 4450          # Недостаточно минут для продолжения сессии
    SESSION_DURATION_EXCEEDED = 4451     # Превышена максимальная длительность сессии
    FEATURE_NOT_AVAILABLE = 4452         # Функция недоступна для текущего тарифа
    DEEPGRAM_CONNECTION_FAILED = 4453    # Ошибка подключения к Deepgram API
    
    # System Maintenance (4460-4469)
    SYSTEM_MAINTENANCE = 4460            # Система находится в режиме maintenance
    SYSTEM_OVERLOAD = 4461              # Система перегружена, попробовать позже
    SYSTEM_SHUTDOWN = 4462              # Система завершает работу


# Маппинг close codes на человекочитаемые описания
CLOSE_CODE_DESCRIPTIONS = {
    # RFC 6455 Standard codes
    WSCloseCode.NORMAL_CLOSURE: "Normal connection closure",
    WSCloseCode.GOING_AWAY: "Server going away or client navigating away", 
    WSCloseCode.PROTOCOL_ERROR: "WebSocket protocol error",
    WSCloseCode.UNSUPPORTED_DATA: "Unsupported data type received",
    WSCloseCode.INVALID_FRAME_PAYLOAD: "Invalid frame payload data",
    WSCloseCode.POLICY_VIOLATION: "Policy violation (generic auth/session/rate limit)",
    WSCloseCode.MESSAGE_TOO_BIG: "Message too big to process",
    WSCloseCode.INTERNAL_ERROR: "Internal server error",
    WSCloseCode.SERVICE_RESTART: "Service restart",
    WSCloseCode.TRY_AGAIN_LATER: "Temporary overload, try again later",
    
    # Custom Security codes
    WSCloseCode.AUTH_TOKEN_EXPIRED: "Authentication token expired",
    WSCloseCode.AUTH_TOKEN_INVALID: "Invalid authentication token",
    WSCloseCode.AUTH_TOKEN_USED: "Authentication token already used",
    WSCloseCode.AUTH_SESSION_INVALID: "Invalid session",
    WSCloseCode.AUTH_INSUFFICIENT_PERMISSIONS: "Insufficient permissions",
    
    WSCloseCode.CONNECTION_LIMIT_EXCEEDED: "Concurrent connection limit exceeded", 
    WSCloseCode.CONNECTION_REGISTRATION_FAILED: "Connection registration failed",
    WSCloseCode.CONNECTION_ALREADY_EXISTS: "Connection already exists for session",
    WSCloseCode.CONNECTION_FORCED_CLOSURE: "Forced connection closure",
    
    WSCloseCode.RATE_LIMIT_BURST_EXCEEDED: "Burst rate limit exceeded",
    WSCloseCode.RATE_LIMIT_OVERALL_EXCEEDED: "Overall rate limit exceeded",
    WSCloseCode.RATE_LIMIT_BYTES_EXCEEDED: "Bytes rate limit exceeded",
    WSCloseCode.RATE_LIMIT_CHUNK_TOO_LARGE: "Audio chunk too large",
    
    WSCloseCode.HEARTBEAT_TIMEOUT: "Heartbeat timeout",
    WSCloseCode.HEARTBEAT_MISSED_LIMIT: "Too many missed heartbeats",
    WSCloseCode.HEARTBEAT_INVALID_RESPONSE: "Invalid heartbeat response",
    
    WSCloseCode.PAYLOAD_FRAME_TOO_LARGE: "WebSocket frame too large",
    WSCloseCode.PAYLOAD_JSON_TOO_LARGE: "JSON message too large", 
    WSCloseCode.PAYLOAD_JSON_INVALID: "Invalid JSON message",
    WSCloseCode.PAYLOAD_AUDIO_INVALID: "Invalid audio chunk",
    WSCloseCode.PAYLOAD_VALIDATION_FAILED: "Payload validation failed",
    
    WSCloseCode.INSUFFICIENT_MINUTES: "Insufficient minutes",
    WSCloseCode.SESSION_DURATION_EXCEEDED: "Session duration exceeded",
    WSCloseCode.FEATURE_NOT_AVAILABLE: "Feature not available for current plan",
    WSCloseCode.DEEPGRAM_CONNECTION_FAILED: "Deepgram connection failed",
    
    WSCloseCode.SYSTEM_MAINTENANCE: "System maintenance mode",
    WSCloseCode.SYSTEM_OVERLOAD: "System overload",
    WSCloseCode.SYSTEM_SHUTDOWN: "System shutdown"
}


def get_close_code_description(code: int) -> str:
    """Получить человекочитаемое описание close code"""
    try:
        ws_code = WSCloseCode(code)
        return CLOSE_CODE_DESCRIPTIONS.get(ws_code, f"Unknown close code: {code}")
    except ValueError:
        return f"Unknown close code: {code}"


def is_security_close_code(code: int) -> bool:
    """Проверить, является ли код close code связанным с security"""
    return 4400 <= code <= 4469


def get_close_code_category(code: int) -> str:
    """Получить категорию close code для логирования и метрик"""
    if 4400 <= code <= 4409:
        return "authentication"
    elif 4410 <= code <= 4419:
        return "connection_management"
    elif 4420 <= code <= 4429:
        return "rate_limiting"
    elif 4430 <= code <= 4439:
        return "heartbeat"
    elif 4440 <= code <= 4449:
        return "payload_validation"
    elif 4450 <= code <= 4459:
        return "business_logic"
    elif 4460 <= code <= 4469:
        return "system_maintenance"
    elif 1000 <= code <= 1015:
        return "rfc6455_standard"
    else:
        return "unknown"
