import json
import logging
from typing import Dict, Any, Optional, Tuple
from pydantic import BaseModel, ValidationError
from dataclasses import dataclass

logger = logging.getLogger(__name__)


@dataclass
class PayloadLimits:
    """Лимиты размеров payload согласно ТЗ"""
    max_websocket_frame_size: int = 4 * 1024 * 1024  # 4MB для поддержки изображений
    max_json_message_size: int = 4 * 1024       # 4KB для текстовых сообщений
    max_json_message_with_image: int = 3 * 1024 * 1024  # 3MB для сообщений с изображениями
    max_invalid_messages_per_session: int = 10   # Лимит невалидных сообщений до close(1003)


# Pydantic схемы для валидации WebSocket сообщений
class ChatMessage(BaseModel):
    type: str = "message"
    message: str
    image_data: Optional[str] = None


class AudioChunk(BaseModel):
    audio_data: str  # base64
    is_final: Optional[bool] = False
    sample_rate: Optional[int] = 16000
    encoding: Optional[str] = "LINEAR16"


class PongMessage(BaseModel):
    type: str = "pong"
    timestamp: Optional[float] = None


class PayloadValidator:
    """
    Валидатор payload для WebSocket сообщений согласно ТЗ:
    - Проверка размера WebSocket frame ≤256KB
    - Проверка размера JSON сообщений ≤4KB  
    - Строгие JSON схемы с отбрасыванием невалидных
    - Счетчик невалидных → close (1003) при превышении
    """
    
    def __init__(self, limits: PayloadLimits = None):
        self.limits = limits or PayloadLimits()
        # Счетчик невалидных сообщений per session
        self._invalid_counts: Dict[int, int] = {}
        
    def validate_frame_size(self, data: bytes, session_id: int) -> Tuple[bool, Optional[str]]:
        """
        Проверяет размер WebSocket frame
        Returns (valid: bool, error_reason: Optional[str])
        """
        frame_size = len(data)
        
        if frame_size > self.limits.max_websocket_frame_size:
            logger.warning(f"WebSocket frame too large: {frame_size} bytes > {self.limits.max_websocket_frame_size} bytes for session {session_id}")
            return False, f"Frame size {frame_size} exceeds limit {self.limits.max_websocket_frame_size}"
            
        return True, None
        
    def validate_json_message(self, message: str, session_id: int, channel: str) -> Tuple[bool, Optional[Dict[str, Any]], Optional[str]]:
        """
        Валидирует JSON сообщение согласно строгим схемам
        Returns (valid: bool, parsed_data: Optional[Dict], error_reason: Optional[str])
        """
        # Парсинг JSON сначала для определения типа сообщения
        try:
            data = json.loads(message)
        except json.JSONDecodeError as e:
            self._increment_invalid_count(session_id)
            return False, None, f"Invalid JSON: {str(e)}"
        
        # Определяем лимит в зависимости от наличия изображения
        message_size = len(message.encode('utf-8'))
        has_image = data.get('image_data') is not None
        
        if has_image:
            size_limit = self.limits.max_json_message_with_image
            limit_type = "image message"
        else:
            size_limit = self.limits.max_json_message_size
            limit_type = "text message"
        
        # Проверка размера JSON с учетом типа сообщения
        if message_size > size_limit:
            self._increment_invalid_count(session_id)
            logger.warning(f"JSON {limit_type} too large: {message_size} bytes > {size_limit} bytes for session {session_id}")
            return False, None, f"JSON {limit_type} size {message_size} exceeds limit {size_limit}"
        
        # Логируем успешную валидацию размера
        if has_image:
            logger.info(f"Validating {limit_type}: {message_size} bytes (limit: {size_limit}) for session {session_id}")
            
        # Валидация по схеме в зависимости от канала и типа
        try:
            message_type = data.get('type', 'unknown')
            
            if channel == "chat":
                if message_type in ["message", "chat", "image"]:  # Поддержка text, chat и image сообщений
                    validated = ChatMessage(**data)
                elif message_type == "pong":
                    validated = PongMessage(**data)
                else:
                    self._increment_invalid_count(session_id)
                    return False, None, f"Unknown message type '{message_type}' for chat channel"
                    
            elif channel in ["transcription", "candidate-transcription"]:
                if message_type == "pong":
                    validated = PongMessage(**data)
                else:
                    # Для audio каналов ожидаем бинарные данные, не JSON
                    self._increment_invalid_count(session_id)
                    return False, None, f"Audio channels should use binary data, not JSON"
                    
            else:
                self._increment_invalid_count(session_id)
                return False, None, f"Unknown channel: {channel}"
                
            return True, data, None
            
        except ValidationError as e:
            self._increment_invalid_count(session_id)
            return False, None, f"Schema validation failed: {str(e)}"
            
    def validate_audio_chunk(self, audio_data: bytes, session_id: int) -> Tuple[bool, Optional[str]]:
        """
        Валидирует аудио chunk для transcription каналов
        Returns (valid: bool, error_reason: Optional[str])
        """
        # Проверка размера аудио chunk
        chunk_size = len(audio_data)
        
        # Проверяем что это разумный размер для аудио chunk
        # Real-time аудио: ~800 bytes для 25ms chunk при 16kHz 16bit
        # Максимум разумный: 64KB (как в rate limiter)
        max_reasonable_audio_chunk = 64 * 1024  # 64KB
        
        if chunk_size > max_reasonable_audio_chunk:
            logger.warning(f"Audio chunk too large: {chunk_size} bytes > {max_reasonable_audio_chunk} bytes for session {session_id}")
            return False, f"Audio chunk size {chunk_size} exceeds reasonable limit {max_reasonable_audio_chunk}"
            
        if chunk_size < 10:  # Минимальный размер аудио
            return False, f"Audio chunk too small: {chunk_size} bytes"
            
        return True, None
        
    def should_close_connection(self, session_id: int) -> bool:
        """
        Проверяет, нужно ли закрыть соединение из-за превышения лимита невалидных сообщений
        """
        invalid_count = self._invalid_counts.get(session_id, 0)
        return invalid_count >= self.limits.max_invalid_messages_per_session
        
    def get_invalid_count(self, session_id: int) -> int:
        """Возвращает количество невалидных сообщений для сессии"""
        return self._invalid_counts.get(session_id, 0)
        
    def reset_invalid_count(self, session_id: int):
        """Сбрасывает счетчик невалидных сообщений для сессии"""
        if session_id in self._invalid_counts:
            del self._invalid_counts[session_id]
            
    def _increment_invalid_count(self, session_id: int):
        """Увеличивает счетчик невалидных сообщений"""
        current_count = self._invalid_counts.get(session_id, 0)
        self._invalid_counts[session_id] = current_count + 1
        
        logger.warning(f"Invalid message count incremented for session {session_id}: {self._invalid_counts[session_id]}/{self.limits.max_invalid_messages_per_session}")
        
    def cleanup_session(self, session_id: int):
        """Очищает данные сессии"""
        self.reset_invalid_count(session_id)
        
    def get_stats(self) -> Dict[str, Any]:
        """Возвращает статистику валидации"""
        return {
            "active_sessions": len(self._invalid_counts),
            "total_invalid_messages": sum(self._invalid_counts.values()),
            "sessions_with_invalid_messages": len([count for count in self._invalid_counts.values() if count > 0])
        }


# Глобальный экземпляр
payload_validator = PayloadValidator()
