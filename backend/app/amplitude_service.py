"""
Amplitude Analytics Service для AI Interview Copilot

Этот сервис обеспечивает интеграцию с Amplitude для отслеживания
пользовательских событий и аналитики продукта.
"""

import os
import asyncio
import requests
import json
from datetime import datetime
from typing import Dict, Any, Optional, List, Union
from app.logging_config import logger
from app.sentry_config import capture_interview_error
from app.config import get_external_services_config, ExternalServicesConfig, app_config

# Импорт для типизации
from typing import TYPE_CHECKING
if TYPE_CHECKING:
    from app.amplitude_schemas import BaseAmplitudeEvent


class AmplitudeService:
    """Сервис для отправки событий в Amplitude Analytics через HTTP API"""
    
    def __init__(self):
        # Получаем типизированную конфигурацию внешних сервисов
        external_config: ExternalServicesConfig = get_external_services_config()
        
        self.api_key = external_config.amplitude_api_key
        self.server_zone = external_config.amplitude_server_zone.value
        self.batch_size = external_config.amplitude_batch_size
        self.flush_interval = int(os.getenv("AMPLITUDE_FLUSH_INTERVAL", "10"))  # Оставляем пока без типизации
        
        # Определяем URL в зависимости от server zone
        if self.server_zone.upper() == "EU":
            self.api_url = "https://api.eu.amplitude.com/2/httpapi"
        else:
            self.api_url = "https://api.amplitude.com/2/httpapi"
        
        if not self.api_key:
            logger.warning("Amplitude API key not configured - analytics will be disabled")
            self.enabled = False
        else:
            self.enabled = True
            logger.info(f"Amplitude service initialized with server zone: {self.server_zone}")
        
        # Накопитель для batch отправки
        self.event_queue = []
        self.retry_queue = []  # Очередь для повторных попыток
    
    @staticmethod
    def format_user_id(user_id: Union[str, int]) -> str:
        """
        Форматирует user_id для Amplitude (минимум 5 символов)
        
        Args:
            user_id: ID пользователя (строка или число)
            
        Returns:
            str: Отформатированный user_id для Amplitude
        """
        user_id_str = str(user_id)
        
        # Amplitude требует минимум 5 символов для user_id
        if len(user_id_str) < 5:
            # Добавляем префикс для коротких ID
            return f"user_{user_id_str.zfill(8)}"  # например: user_00000042
        
        return user_id_str
    
    def is_enabled(self) -> bool:
        """Проверка, доступен ли сервис Amplitude"""
        return self.enabled and bool(self.api_key)
    
    async def track_event_schema(self, event: 'BaseAmplitudeEvent') -> bool:
        """
        Отправка события используя схему из amplitude_schemas.py
        
        Args:
            event: Экземпляр события с типизированными свойствами
            
        Returns:
            bool: Успешно ли отправлено событие
        """
        if not self.is_enabled():
            logger.debug(f"Amplitude disabled - skipping event: {event.event_type}")
            return False
        
        try:
            amplitude_event = event.to_amplitude_format()
            
            # Форматируем user_id для Amplitude
            amplitude_event["user_id"] = self.format_user_id(amplitude_event["user_id"])
            
            # Добавляем environment из типизированной конфигурации
            amplitude_event["event_properties"]["environment"] = app_config.environment.value
            
            logger.info(f"Sending {event.event_type} event for user {amplitude_event['user_id']} to Amplitude API: {self.api_url}")
            logger.debug(f"Event payload: {amplitude_event}")
            
            result = await self._send_events([amplitude_event])
            
            if result:
                logger.info(f"Successfully sent {event.event_type} event for user {amplitude_event['user_id']} to Amplitude")
            else:
                logger.error(f"Failed to send {event.event_type} event for user {amplitude_event['user_id']} to Amplitude")
            
            return result
            
        except Exception as e:
            logger.error(f"Failed to track Amplitude event {event.event_type}: {str(e)}")
            capture_interview_error(
                "amplitude_schema_tracking_error",
                user_id=event.user_id,
                event_type=event.event_type.value if hasattr(event.event_type, 'value') else str(event.event_type),
                error=str(e)
            )
            return False
    
    async def track_event(
        self, 
        user_id: str, 
        event_type: str, 
        event_properties: Dict[str, Any] = None,
        user_properties: Dict[str, Any] = None,
        device_id: str = None
    ) -> bool:
        """
        Отправка события в Amplitude через HTTP API
        
        Args:
            user_id: ID пользователя
            event_type: Тип события (например, 'user_registered')
            event_properties: Свойства события
            user_properties: Свойства пользователя
            device_id: ID устройства (опционально)
            
        Returns:
            bool: Успешно ли отправлено событие
        """
        if not self.is_enabled():
            logger.debug(f"Amplitude disabled - skipping event: {event_type}")
            return False
        
        try:
            # Подготавливаем событие
            event = {
                "user_id": self.format_user_id(user_id),  # Используем форматирование
                "event_type": event_type,
                "time": int(datetime.utcnow().timestamp() * 1000),  # миллисекунды
                "event_properties": event_properties or {},
                "user_properties": user_properties or {},
                "platform": "AI Interview Copilot Backend",
                "language": "ru",
                "ip": "$remote"  # Amplitude автоматически определит IP
            }
            
            if device_id:
                event["device_id"] = device_id
            
            # Добавляем метаданные
            event["event_properties"].update({
                "source": "ai-interview-copilot_backend",
                "environment": app_config.environment.value,
                "timestamp": datetime.utcnow().isoformat()
            })
            
            # Отправляем событие немедленно
            return await self._send_events([event])
            
        except Exception as e:
            logger.error(f"Failed to track Amplitude event {event_type}: {str(e)}")
            capture_interview_error(
                "amplitude_tracking_error",
                user_id=user_id,
                event_type=event_type,
                error=str(e)
            )
            return False
    
    async def _send_events(self, events: List[Dict[str, Any]], retry_count: int = 0) -> bool:
        """Отправка событий в Amplitude API с retry логикой"""
        max_retries = 3
        
        try:
            payload = {
                "api_key": self.api_key,
                "events": events
            }
            
            # Асинхронная отправка HTTP запроса
            loop = asyncio.get_event_loop()
            response = await loop.run_in_executor(
                None,
                lambda: requests.post(
                    self.api_url,
                    json=payload,
                    headers={"Content-Type": "application/json"},
                    timeout=10
                )
            )
            
            if response.status_code == 200:
                result = response.json()
                if result.get("code") == 200:
                    logger.info(f"Successfully sent {len(events)} events to Amplitude API. Response: {result}")
                    return True
                else:
                    logger.error(f"Amplitude API error: {result}")
                    if retry_count < max_retries:
                        await asyncio.sleep(2 ** retry_count)  # Exponential backoff
                        return await self._send_events(events, retry_count + 1)
                    return False
            else:
                logger.error(f"Amplitude HTTP error {response.status_code}: {response.text}")
                if retry_count < max_retries and response.status_code >= 500:
                    await asyncio.sleep(2 ** retry_count)
                    return await self._send_events(events, retry_count + 1)
                return False
                
        except Exception as e:
            logger.error(f"Failed to send events to Amplitude: {str(e)}")
            if retry_count < max_retries:
                await asyncio.sleep(2 ** retry_count)
                return await self._send_events(events, retry_count + 1)
            return False
    
    async def track_event_batch(self, event: 'BaseAmplitudeEvent') -> bool:
        """
        Добавление события в batch для отправки группой
        
        Args:
            event: Событие для добавления в batch
            
        Returns:
            bool: Успешно ли добавлено в очередь
        """
        if not self.is_enabled():
            return False
        
        try:
            amplitude_event = event.to_amplitude_format()
            amplitude_event["event_properties"]["environment"] = app_config.environment.value
            
            self.event_queue.append(amplitude_event)
            
            # Если достигли batch_size, отправляем немедленно
            if len(self.event_queue) >= self.batch_size:
                return await self.flush()
                
            return True
            
        except Exception as e:
            logger.error(f"Failed to add event to batch: {str(e)}")
            return False
    
    async def identify_user(
        self, 
        user_id: str, 
        user_properties: Dict[str, Any]
    ) -> bool:
        """
        Обновление свойств пользователя в Amplitude
        
        Args:
            user_id: ID пользователя
            user_properties: Свойства для обновления
            
        Returns:
            bool: Успешно ли обновлены свойства
        """
        if not self.is_enabled():
            return False
        
        # Отправляем событие $identify с пользовательскими свойствами
        return await self.track_event(
            user_id=user_id,
            event_type="$identify",
            user_properties=user_properties
        )
    
    async def flush(self) -> bool:
        """Принудительная отправка всех накопленных событий"""
        if not self.is_enabled() or not self.event_queue:
            return True
        
        try:
            events_to_send = self.event_queue.copy()
            self.event_queue.clear()
            
            result = await self._send_events(events_to_send)
            logger.debug(f"Flushed {len(events_to_send)} Amplitude events")
            return result
        except Exception as e:
            logger.error(f"Failed to flush Amplitude events: {str(e)}")
            return False


# События для AI Interview Copilot
class AI Interview CopilotEvents:
    """Константы событий для AI Interview Copilot"""
    
    # Пользовательские события
    USER_REGISTERED = "user_registered"
    USER_LOGIN = "user_login"
    USER_LOGOUT = "user_logout"
    
    # События сессий
    SESSION_STARTED = "session_started"
    SESSION_COMPLETED = "session_completed"
    SESSION_AUTO_CLOSED = "session_auto_closed"
    SESSION_REOPENED = "session_reopened"
    
    # AI события
    GEMINI_AI_INITIALIZED = "gemini_ai_initialized"
    AI_RESPONSE_GENERATED = "ai_response_generated"
    
    # WebSocket события
    WEBSOCKET_CONNECTED = "websocket_connected"
    WEBSOCKET_DISCONNECTED = "websocket_disconnected"
    
    # Файловые события
    RESUME_UPLOADED = "resume_uploaded"
    RESUME_DOWNLOADED = "resume_downloaded"
    RESUME_DELETED = "resume_deleted"
    
    # Транскрипция
    TRANSCRIPTION_STARTED = "transcription_started"
    TRANSCRIPTION_COMPLETED = "transcription_completed"
    
    # Минуты
    MINUTES_CONSUMED = "minutes_consumed"
    MINUTES_ADDED = "minutes_added"
    
    # Лимиты регистрации
    REGISTRATION_LIMIT_REACHED = "registration_limit_reached"
    REGISTRATION_LIMIT_CHECK = "registration_limit_check"
    
    # Блог
    BLOG_POST_VIEWED = "blog_post_viewed"
    BLOG_CATEGORY_VIEWED = "blog_category_viewed"
    
    # Ошибки
    ERROR_OCCURRED = "error_occurred"
    API_ERROR = "api_error"


class AmplitudeTracker:
    """Удобный интерфейс для трекинга специфичных событий AI Interview Copilot"""
    
    def __init__(self, amplitude_service: AmplitudeService):
        self.amplitude = amplitude_service
    
    async def track_user_registration(
        self, 
        user_id: int, 
        email: str, 
        name: str,
        registration_method: str = "email",
        ip_address: str = None
    ):
        """Трекинг регистрации пользователя"""
        await self.amplitude.track_event(
            user_id=str(user_id),
            event_type=AI Interview CopilotEvents.USER_REGISTERED,
            event_properties={
                "email": email,
                "name": name,
                "registration_method": registration_method,
                "ip_address": ip_address
            },
            user_properties={
                "email": email,
                "name": name,
                "registration_date": datetime.utcnow().isoformat(),
                "registration_method": registration_method
            }
        )
    
    async def track_user_login(self, user_id: int, login_method: str = "email"):
        """Трекинг входа пользователя"""
        await self.amplitude.track_event(
            user_id=str(user_id),
            event_type=AI Interview CopilotEvents.USER_LOGIN,
            event_properties={
                "login_method": login_method
            }
        )
    
    async def track_session_started(
        self, 
        user_id: int, 
        session_id: int,
        position: str,
        vacancy_url: str = None
    ):
        """Трекинг начала AI-сессии"""
        await self.amplitude.track_event(
            user_id=str(user_id),
            event_type=AI Interview CopilotEvents.SESSION_STARTED,
            event_properties={
                "session_id": session_id,
                "position": position,
                "vacancy_url": vacancy_url
            }
        )
    
    async def track_session_completed(
        self, 
        user_id: int, 
        session_id: int,
        duration_minutes: float,
        message_count: int = 0
    ):
        """Трекинг завершения сессии"""
        await self.amplitude.track_event(
            user_id=str(user_id),
            event_type=AI Interview CopilotEvents.SESSION_COMPLETED,
            event_properties={
                "session_id": session_id,
                "duration_minutes": duration_minutes,
                "message_count": message_count
            }
        )
    
    async def track_registration_limit_reached(
        self, 
        current_registrations: int,
        limit: int,
        ip_address: str = None
    ):
        """Трекинг достижения лимита регистраций"""
        await self.amplitude.track_event(
            user_id="anonymous",  # Анонимное событие
            event_type=AI Interview CopilotEvents.REGISTRATION_LIMIT_REACHED,
            event_properties={
                "current_registrations": current_registrations,
                "limit": limit,
                "ip_address": ip_address
            }
        )
    
    async def track_resume_uploaded(self, user_id: int, file_type: str, file_size: int):
        """Трекинг загрузки резюме"""
        await self.amplitude.track_event(
            user_id=str(user_id),
            event_type=AI Interview CopilotEvents.RESUME_UPLOADED,
            event_properties={
                "file_type": file_type,
                "file_size_bytes": file_size
            }
        )
    
    async def track_error(
        self, 
        user_id: str, 
        error_type: str, 
        error_message: str,
        endpoint: str = None
    ):
        """Трекинг ошибок"""
        await self.amplitude.track_event(
            user_id=str(user_id),
            event_type=AI Interview CopilotEvents.ERROR_OCCURRED,
            event_properties={
                "error_type": error_type,
                "error_message": error_message,
                "endpoint": endpoint
            }
        )


# Глобальный экземпляр сервиса
amplitude_service = AmplitudeService()
amplitude_tracker = AmplitudeTracker(amplitude_service)

# Экспорт для использования в других модулях
__all__ = [
    'AmplitudeService',
    'AmplitudeTracker', 
    'AI Interview CopilotEvents',
    'amplitude_service',
    'amplitude_tracker'
]
