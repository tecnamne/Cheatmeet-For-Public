"""
Security Metrics and Logging для WebSocket Security System.

Система мониторинга и логирования событий безопасности WebSocket соединений.
Включает метрики для Prometheus и структурированное логирование для анализа.
"""

import time
import logging
from typing import Dict, Optional, Any
from collections import defaultdict, deque
from datetime import datetime, timezone
from dataclasses import dataclass, asdict
from enum import Enum

from .close_codes import WSCloseCode, get_close_code_category, is_security_close_code


class SecurityEventType(Enum):
    """Типы событий безопасности для логирования"""
    
    # Authentication events
    AUTH_TOKEN_EXPIRED = "auth_token_expired"
    AUTH_TOKEN_INVALID = "auth_token_invalid" 
    AUTH_TOKEN_REUSED = "auth_token_reused"
    AUTH_SESSION_INVALID = "auth_session_invalid"
    
    # Connection management events
    CONNECTION_LIMIT_EXCEEDED = "connection_limit_exceeded"
    CONNECTION_REGISTRATION_FAILED = "connection_registration_failed"
    CONNECTION_FORCED_CLOSURE = "connection_forced_closure"
    
    # Rate limiting events
    RATE_LIMIT_BURST_EXCEEDED = "rate_limit_burst_exceeded"
    RATE_LIMIT_OVERALL_EXCEEDED = "rate_limit_overall_exceeded"
    RATE_LIMIT_BYTES_EXCEEDED = "rate_limit_bytes_exceeded"
    
    # Heartbeat events
    HEARTBEAT_TIMEOUT = "heartbeat_timeout"
    HEARTBEAT_MISSED_LIMIT = "heartbeat_missed_limit"
    
    # Payload validation events
    PAYLOAD_FRAME_TOO_LARGE = "payload_frame_too_large"
    PAYLOAD_JSON_INVALID = "payload_json_invalid"
    PAYLOAD_AUDIO_INVALID = "payload_audio_invalid"
    
    # System events
    SYSTEM_OVERLOAD = "system_overload"
    DEEPGRAM_CONNECTION_FAILED = "deepgram_connection_failed"


@dataclass
class SecurityEvent:
    """Структура события безопасности"""
    event_type: SecurityEventType
    timestamp: datetime
    user_id: Optional[int] = None
    session_id: Optional[int] = None
    connection_type: Optional[str] = None  # "chat", "transcription", "candidate-transcription"
    close_code: Optional[int] = None
    details: Optional[Dict[str, Any]] = None
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    
    def to_dict(self) -> Dict[str, Any]:
        """Конвертация в словарь для JSON логирования"""
        result = asdict(self)
        result['event_type'] = self.event_type.value
        result['timestamp'] = self.timestamp.isoformat()
        return result


class SecurityMetrics:
    """In-memory метрики безопасности для мониторинга"""
    
    def __init__(self):
        # Connection counters
        self.active_connections = defaultdict(int)  # {connection_type: count}
        self.total_connections_created = defaultdict(int)
        self.connections_closed_by_code = defaultdict(int)  # {close_code: count}
        
        # Rate limiting counters
        self.rate_limit_violations = defaultdict(int)  # {violation_type: count}
        
        # Authentication counters
        self.auth_failures = defaultdict(int)  # {failure_type: count}
        
        # Heartbeat monitoring
        self.heartbeat_timeouts = defaultdict(int)  # {connection_type: count}
        
        # Payload validation
        self.payload_validation_failures = defaultdict(int)  # {validation_type: count}
        
        # Recent events (sliding window for rate calculation)
        self.recent_events = defaultdict(lambda: deque(maxlen=1000))  # {event_type: deque[timestamp]}
        
        # Performance metrics
        self.connection_durations = defaultdict(list)  # {connection_type: [durations]}
        
    def record_connection_created(self, connection_type: str, user_id: int, session_id: int):
        """Записать создание соединения"""
        self.active_connections[connection_type] += 1
        self.total_connections_created[connection_type] += 1
        
    def record_connection_closed(self, connection_type: str, close_code: int, duration_seconds: float):
        """Записать закрытие соединения"""
        self.active_connections[connection_type] = max(0, self.active_connections[connection_type] - 1)
        self.connections_closed_by_code[close_code] += 1
        self.connection_durations[connection_type].append(duration_seconds)
        
        # Keep only last 10000 durations
        if len(self.connection_durations[connection_type]) > 10000:
            self.connection_durations[connection_type] = self.connection_durations[connection_type][-5000:]
    
    def record_rate_limit_violation(self, violation_type: str, user_id: int):
        """Записать нарушение rate limit"""
        self.rate_limit_violations[violation_type] += 1
        self.recent_events[f"rate_limit_{violation_type}"].append(time.time())
    
    def record_auth_failure(self, failure_type: str):
        """Записать ошибку аутентификации"""
        self.auth_failures[failure_type] += 1
        self.recent_events[f"auth_{failure_type}"].append(time.time())
    
    def record_heartbeat_timeout(self, connection_type: str):
        """Записать timeout heartbeat"""
        self.heartbeat_timeouts[connection_type] += 1
        self.recent_events[f"heartbeat_timeout_{connection_type}"].append(time.time())
    
    def record_payload_validation_failure(self, validation_type: str):
        """Записать ошибку валидации payload"""
        self.payload_validation_failures[validation_type] += 1
        self.recent_events[f"payload_{validation_type}"].append(time.time())
    
    def get_event_rate(self, event_type: str, window_seconds: int = 60) -> float:
        """Получить частоту событий в событий/секунду за последний период"""
        now = time.time()
        cutoff = now - window_seconds
        events = self.recent_events[event_type]
        
        # Remove old events
        while events and events[0] < cutoff:
            events.popleft()
            
        return len(events) / window_seconds if window_seconds > 0 else 0.0
    
    def get_metrics_summary(self) -> Dict[str, Any]:
        """Получить сводку всех метрик"""
        return {
            "active_connections": dict(self.active_connections),
            "total_connections_created": dict(self.total_connections_created),
            "connections_closed_by_code": dict(self.connections_closed_by_code),
            "rate_limit_violations": dict(self.rate_limit_violations),
            "auth_failures": dict(self.auth_failures),
            "heartbeat_timeouts": dict(self.heartbeat_timeouts),
            "payload_validation_failures": dict(self.payload_validation_failures),
            "recent_event_rates_per_minute": {
                event_type: self.get_event_rate(event_type, 60)
                for event_type in self.recent_events.keys()
            },
            "avg_connection_duration_seconds": {
                conn_type: sum(durations) / len(durations) if durations else 0.0
                for conn_type, durations in self.connection_durations.items()
            }
        }


class SecurityLogger:
    """Система логирования событий безопасности"""
    
    def __init__(self, logger_name: str = "websocket_security"):
        self.logger = logging.getLogger(logger_name)
        self.metrics = SecurityMetrics()
    
    def log_security_event(self, event: SecurityEvent):
        """Логировать событие безопасности"""
        # Структурированное логирование
        extra_data = {
            "security_event": True,
            "event_type": event.event_type.value,
            "user_id": event.user_id,
            "session_id": event.session_id,
            "connection_type": event.connection_type,
            "close_code": event.close_code,
            "close_code_category": get_close_code_category(event.close_code) if event.close_code else None,
            "is_security_violation": is_security_close_code(event.close_code) if event.close_code else False,
            "details": event.details,
            "timestamp": event.timestamp.isoformat()
        }
        
        # Определение уровня логирования
        if event.event_type in [
            SecurityEventType.RATE_LIMIT_BURST_EXCEEDED,
            SecurityEventType.RATE_LIMIT_OVERALL_EXCEEDED,
            SecurityEventType.CONNECTION_LIMIT_EXCEEDED,
            SecurityEventType.AUTH_TOKEN_REUSED,
            SecurityEventType.PAYLOAD_FRAME_TOO_LARGE
        ]:
            log_level = logging.WARNING
        elif event.event_type in [
            SecurityEventType.AUTH_TOKEN_EXPIRED,
            SecurityEventType.HEARTBEAT_TIMEOUT
        ]:
            log_level = logging.INFO
        else:
            log_level = logging.ERROR
        
        # Логирование
        message = f"WebSocket Security Event: {event.event_type.value}"
        if event.user_id:
            message += f" (user: {event.user_id})"
        if event.session_id:
            message += f" (session: {event.session_id})"
        if event.connection_type:
            message += f" (type: {event.connection_type})"
            
        self.logger.log(log_level, message, extra=extra_data)
        
        # Обновление метрик
        self._update_metrics(event)
    
    def _update_metrics(self, event: SecurityEvent):
        """Обновить метрики на основе события"""
        if event.event_type == SecurityEventType.CONNECTION_LIMIT_EXCEEDED:
            self.metrics.record_rate_limit_violation("connection_limit", event.user_id)
            
        elif event.event_type in [SecurityEventType.RATE_LIMIT_BURST_EXCEEDED, SecurityEventType.RATE_LIMIT_OVERALL_EXCEEDED]:
            self.metrics.record_rate_limit_violation("message_rate", event.user_id)
            
        elif event.event_type == SecurityEventType.RATE_LIMIT_BYTES_EXCEEDED:
            self.metrics.record_rate_limit_violation("bytes_rate", event.user_id)
            
        elif event.event_type in [SecurityEventType.AUTH_TOKEN_EXPIRED, SecurityEventType.AUTH_TOKEN_INVALID, SecurityEventType.AUTH_TOKEN_REUSED]:
            self.metrics.record_auth_failure(event.event_type.value)
            
        elif event.event_type in [SecurityEventType.HEARTBEAT_TIMEOUT, SecurityEventType.HEARTBEAT_MISSED_LIMIT]:
            self.metrics.record_heartbeat_timeout(event.connection_type or "unknown")
            
        elif event.event_type in [SecurityEventType.PAYLOAD_FRAME_TOO_LARGE, SecurityEventType.PAYLOAD_JSON_INVALID, SecurityEventType.PAYLOAD_AUDIO_INVALID]:
            self.metrics.record_payload_validation_failure(event.event_type.value)
    
    def log_connection_created(self, user_id: int, session_id: int, connection_type: str):
        """Логировать создание соединения"""
        self.metrics.record_connection_created(connection_type, user_id, session_id)
        
        event = SecurityEvent(
            event_type=SecurityEventType.CONNECTION_REGISTRATION_FAILED,  # Placeholder, not an actual failure
            timestamp=datetime.now(timezone.utc),
            user_id=user_id,
            session_id=session_id,
            connection_type=connection_type
        )
        
        self.logger.info(
            f"WebSocket connection created: user={user_id}, session={session_id}, type={connection_type}",
            extra={
                "connection_event": True,
                "action": "created",
                "user_id": user_id,
                "session_id": session_id,
                "connection_type": connection_type
            }
        )
    
    def log_connection_closed(self, user_id: int, session_id: int, connection_type: str, 
                            close_code: int, duration_seconds: float):
        """Логировать закрытие соединения"""
        self.metrics.record_connection_closed(connection_type, close_code, duration_seconds)
        
        self.logger.info(
            f"WebSocket connection closed: user={user_id}, session={session_id}, type={connection_type}, "
            f"code={close_code}, duration={duration_seconds:.2f}s",
            extra={
                "connection_event": True,
                "action": "closed", 
                "user_id": user_id,
                "session_id": session_id,
                "connection_type": connection_type,
                "close_code": close_code,
                "close_code_category": get_close_code_category(close_code),
                "duration_seconds": duration_seconds,
                "is_security_violation": is_security_close_code(close_code)
            }
        )
    
    def get_security_summary(self) -> Dict[str, Any]:
        """Получить сводку безопасности"""
        return {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "metrics": self.metrics.get_metrics_summary()
        }


# Global security logger instance
security_logger = SecurityLogger()


# Convenience functions для упрощения использования
def log_auth_failure(failure_type: str, user_id: Optional[int] = None, details: Optional[Dict] = None):
    """Удобная функция для логирования ошибок аутентификации"""
    event_type_map = {
        "token_expired": SecurityEventType.AUTH_TOKEN_EXPIRED,
        "token_invalid": SecurityEventType.AUTH_TOKEN_INVALID,
        "token_reused": SecurityEventType.AUTH_TOKEN_REUSED,
        "session_invalid": SecurityEventType.AUTH_SESSION_INVALID
    }
    
    event_type = event_type_map.get(failure_type, SecurityEventType.AUTH_TOKEN_INVALID)
    
    event = SecurityEvent(
        event_type=event_type,
        timestamp=datetime.now(timezone.utc),
        user_id=user_id,
        details=details
    )
    
    security_logger.log_security_event(event)


def log_rate_limit_violation(violation_type: str, user_id: int, session_id: Optional[int] = None, 
                           connection_type: Optional[str] = None, details: Optional[Dict] = None):
    """Удобная функция для логирования нарушений rate limit"""
    event_type_map = {
        "burst_exceeded": SecurityEventType.RATE_LIMIT_BURST_EXCEEDED,
        "overall_exceeded": SecurityEventType.RATE_LIMIT_OVERALL_EXCEEDED,
        "bytes_exceeded": SecurityEventType.RATE_LIMIT_BYTES_EXCEEDED
    }
    
    event_type = event_type_map.get(violation_type, SecurityEventType.RATE_LIMIT_OVERALL_EXCEEDED)
    
    event = SecurityEvent(
        event_type=event_type,
        timestamp=datetime.now(timezone.utc),
        user_id=user_id,
        session_id=session_id,
        connection_type=connection_type,
        details=details
    )
    
    security_logger.log_security_event(event)


def log_connection_security_event(event_type: str, user_id: int, session_id: int, 
                                connection_type: str, close_code: Optional[int] = None, 
                                details: Optional[Dict] = None):
    """Удобная функция для логирования событий соединений"""
    event_type_map = {
        "limit_exceeded": SecurityEventType.CONNECTION_LIMIT_EXCEEDED,
        "registration_failed": SecurityEventType.CONNECTION_REGISTRATION_FAILED,
        "forced_closure": SecurityEventType.CONNECTION_FORCED_CLOSURE
    }
    
    event_type_enum = event_type_map.get(event_type, SecurityEventType.CONNECTION_REGISTRATION_FAILED)
    
    event = SecurityEvent(
        event_type=event_type_enum,
        timestamp=datetime.now(timezone.utc),
        user_id=user_id,
        session_id=session_id,
        connection_type=connection_type,
        close_code=close_code,
        details=details
    )
    
    security_logger.log_security_event(event)
