"""
Схемы событий для Amplitude Analytics в AI Interview Copilot

Определяет структуры всех аналитических событий и их свойства
для обеспечения консистентности трекинга.
"""

from pydantic import BaseModel
from typing import Dict, Any, Optional, List
from datetime import datetime
from enum import Enum


class EventType(str, Enum):
    """Типы событий в AI Interview Copilot"""
    
    # Authentication Events
    USER_REGISTERED = "user_registered"
    USER_LOGIN = "user_login"
    USER_LOGOUT = "user_logout"
    PASSWORD_CHANGED = "password_changed"
    ACCOUNT_DELETED = "account_deleted"
    ACCOUNT_RECOVERED = "account_recovered"
    
    # Session Lifecycle Events  
    SESSION_CREATED = "session_created"
    SESSION_STARTED = "session_started"
    SESSION_COMPLETED = "session_completed"
    SESSION_ABANDONED = "session_abandoned"
    SESSION_AUTO_CLOSED = "session_auto_closed"
    SESSION_LOAD_TIME = "session_load_time"
    SESSION_CLOSED = "session_closed"
    SESSION_REOPENED = "session_reopened"
    SESSION_HISTORY_VIEWED = "session_history_viewed"
    SESSION_ANALYSIS_VIEWED = "session_analysis_viewed"
    
    # Interview Process Events
    INTERVIEW_STARTED = "interview_started"
    INTERVIEW_ENDED = "interview_ended"
    TRANSCRIPTION_STARTED = "transcription_started"
    TRANSCRIPTION_RECEIVED = "transcription_received"
    CANDIDATE_TRANSCRIPTION_STARTED = "candidate_transcription_started"
    AI_QUESTION_ASKED = "ai_question_asked"
    AI_RESPONSE_RECEIVED = "ai_response_received"
    AI_INTERACTION = "ai_interaction"
    
    # Minutes & Payment Events
    MINUTES_DEDUCTED = "minutes_deducted"
    MINUTES_WARNING = "minutes_warning"
    MINUTES_EXHAUSTED = "minutes_exhausted"
    MINUTES_ADDED = "minutes_added"
    FORCE_DISCONNECT = "force_disconnect"
    
    # File Management Events
    RESUME_UPLOADED = "resume_uploaded"
    RESUME_DOWNLOADED = "resume_downloaded"
    RESUME_REPLACED = "resume_replaced"
    RESUME_DELETED = "resume_deleted"
    
    # Profile Events
    PROFILE_UPDATED = "profile_updated"
    
    # Error Events
    WEBSOCKET_ERROR = "websocket_error"
    DEEPGRAM_ERROR = "deepgram_error"
    GEMINI_ERROR = "gemini_error"
    API_ERROR = "api_error"
    
    # Activity Events
    ACTIVITY_WARNING_SENT = "activity_warning_sent"
    SESSION_KEPT_ALIVE = "session_kept_alive"
    
    # Admin Events
    ADMIN_MINUTES_ADDED = "admin_minutes_added"
    ADMIN_FORCE_DISCONNECT = "admin_force_disconnect"
    
    # System Events
    SYSTEM_TEST = "system_test"


class RegistrationMethod(str, Enum):
    """Методы регистрации"""
    EMAIL = "email"
    GOOGLE = "google"
    VK = "vk"


class SessionEndReason(str, Enum):
    """Причины завершения сессии"""
    USER_CLOSED = "user_closed"
    MINUTES_EXHAUSTED = "minutes_exhausted"
    INACTIVITY = "inactivity"
    ERROR = "error"
    ADMIN_CLOSED = "admin_closed"


class BaseAmplitudeEvent(BaseModel):
    """Базовая модель для всех Amplitude событий"""
    user_id: str
    event_type: EventType
    event_properties: Dict[str, Any] = {}
    user_properties: Dict[str, Any] = {}
    device_id: Optional[str] = None
    session_id: Optional[int] = None
    
    def to_amplitude_format(self) -> Dict[str, Any]:
        """Преобразует событие в формат Amplitude API"""
        event = {
            "user_id": self.user_id,
            "event_type": self.event_type.value,
            "time": int(datetime.utcnow().timestamp() * 1000),
            "event_properties": {
                **self.event_properties,
                "source": "ai-interview-copilot_backend",
                "environment": "development",  # будет браться из ENV
                "timestamp": datetime.utcnow().isoformat()
            },
            "user_properties": self.user_properties,
            "platform": "AI Interview Copilot Backend",
            "language": "ru"
        }
        
        if self.device_id:
            event["device_id"] = self.device_id
            
        if self.session_id:
            event["session_id"] = self.session_id
            
        return event


# Authentication Events

class UserRegisteredEvent(BaseAmplitudeEvent):
    """Событие регистрации пользователя"""
    event_type: EventType = EventType.USER_REGISTERED
    
    def __init__(
        self,
        user_id: str,
        email: str,
        registration_method: RegistrationMethod,
        name: Optional[str] = None,
        **kwargs
    ):
        event_properties = {
            "registration_method": registration_method.value,
            "email_domain": email.split('@')[1] if '@' in email else 'unknown',
            "has_name": bool(name)
        }
        
        user_properties = {
            "email": email,
            "registration_date": datetime.utcnow().isoformat(),
            "registration_method": registration_method.value
        }
        
        if name:
            user_properties["name"] = name
            
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            user_properties=user_properties,
            **kwargs
        )


class UserLoginEvent(BaseAmplitudeEvent):
    """Событие входа пользователя"""
    event_type: EventType = EventType.USER_LOGIN
    
    def __init__(
        self,
        user_id: str,
        login_method: RegistrationMethod,
        remember_me: bool = False,
        **kwargs
    ):
        event_properties = {
            "login_method": login_method.value,
            "remember_me": remember_me
        }
        
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            **kwargs
        )


class UserLogoutEvent(BaseAmplitudeEvent):
    """Событие выхода пользователя"""
    event_type: EventType = EventType.USER_LOGOUT
    
    def __init__(
        self,
        user_id: str,
        session_duration_minutes: Optional[float] = None,
        **kwargs
    ):
        event_properties = {}
        if session_duration_minutes is not None:
            event_properties["session_duration_minutes"] = round(session_duration_minutes, 2)
        
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            **kwargs
        )


# Session Events

class SessionCreatedEvent(BaseAmplitudeEvent):
    """Событие создания сессии"""
    event_type: EventType = EventType.SESSION_CREATED
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        position: str,
        vacancy_url: Optional[str] = None,
        goal: Optional[str] = None,
        **kwargs
    ):
        event_properties = {
            "position": position,
            "has_vacancy_url": bool(vacancy_url),
            "has_goal": bool(goal),
            "goal_length": len(goal) if goal else 0
        }
        
        if vacancy_url:
            # Извлекаем домен из URL вакансии
            try:
                from urllib.parse import urlparse
                domain = urlparse(vacancy_url).netloc
                event_properties["vacancy_domain"] = domain
            except:
                event_properties["vacancy_domain"] = "unknown"
                
        super().__init__(
            user_id=user_id,
            session_id=session_id,
            event_properties=event_properties,
            **kwargs
        )


class SessionStartedEvent(BaseAmplitudeEvent):
    """Событие начала интервью (Gemini готов)"""
    event_type: EventType = EventType.SESSION_STARTED
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        gemini_cache_id: str,
        user_minutes: int,
        **kwargs
    ):
        event_properties = {
            "gemini_cache_id": gemini_cache_id,
            "user_minutes_at_start": user_minutes
        }
        
        super().__init__(
            user_id=user_id,
            session_id=session_id,
            event_properties=event_properties,
            **kwargs
        )


class SessionCompletedEvent(BaseAmplitudeEvent):
    """Событие завершения сессии"""
    event_type: EventType = EventType.SESSION_COMPLETED
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        duration_minutes: float,
        end_reason: SessionEndReason,
        messages_count: int = 0,
        transcriptions_count: int = 0,
        ai_responses_count: int = 0,
        remaining_minutes: int = 0,
        **kwargs
    ):
        event_properties = {
            "duration_minutes": round(duration_minutes, 2),
            "end_reason": end_reason.value,
            "messages_count": messages_count,
            "transcriptions_count": transcriptions_count,
            "ai_responses_count": ai_responses_count,
            "remaining_minutes": remaining_minutes,
            "engagement_score": min(messages_count + transcriptions_count, 100)  # простая метрика
        }
        
        super().__init__(
            user_id=user_id,
            session_id=session_id,
            event_properties=event_properties,
            **kwargs
        )


class SessionAbandonedEvent(BaseAmplitudeEvent):
    """Событие брошенной сессии (автозакрытие по неактивности)"""
    event_type: EventType = EventType.SESSION_ABANDONED
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        position: str,
        duration_minutes: float,
        inactivity_minutes: float = 6.0,
        warning_sent: bool = True,
        **kwargs
    ):
        event_properties = {
            "position": position,
            "duration_minutes": round(duration_minutes, 2),
            "inactivity_minutes": inactivity_minutes,
            "warning_sent": warning_sent,
            "abandonment_reason": "inactivity_timeout"
        }
        
        super().__init__(
            user_id=user_id,
            session_id=session_id,
            event_properties=event_properties,
            **kwargs
        )


class SessionLoadTimeEvent(BaseAmplitudeEvent):
    """Событие времени загрузки сессии"""
    event_type: EventType = EventType.SESSION_LOAD_TIME
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        load_time_seconds: float,
        gemini_cache_time_seconds: Optional[float] = None,
        **kwargs
    ):
        event_properties = {
            "load_time_seconds": round(load_time_seconds, 2)
        }
        if gemini_cache_time_seconds is not None:
            event_properties["gemini_cache_time_seconds"] = round(gemini_cache_time_seconds, 2)
        
        super().__init__(
            user_id=user_id,
            session_id=session_id,
            event_properties=event_properties,
            **kwargs
        )


# Interview Process Events

class InterviewStartedEvent(BaseAmplitudeEvent):
    """Событие начала интервью (первое WebSocket подключение)"""
    event_type: EventType = EventType.INTERVIEW_STARTED
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        connection_type: str,  # "chat", "transcription", "candidate"
        **kwargs
    ):
        event_properties = {
            "connection_type": connection_type
        }
        
        super().__init__(
            user_id=user_id,
            session_id=session_id,
            event_properties=event_properties,
            **kwargs
        )


class TranscriptionReceivedEvent(BaseAmplitudeEvent):
    """Событие получения транскрипции"""
    event_type: EventType = EventType.TRANSCRIPTION_RECEIVED
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        transcription_type: str,  # "interviewer", "candidate"
        word_count: int,
        is_final: bool = True,
        **kwargs
    ):
        event_properties = {
            "transcription_type": transcription_type,
            "word_count": word_count,
            "is_final": is_final
        }
        
        super().__init__(
            user_id=user_id,
            session_id=session_id,
            event_properties=event_properties,
            **kwargs
        )


class AIInteractionEvent(BaseAmplitudeEvent):
    """Событие взаимодействия с AI"""
    event_type: EventType = EventType.AI_INTERACTION
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        question_length: int,
        response_length: int,
        response_time_ms: int,
        **kwargs
    ):
        event_properties = {
            "question_length": question_length,
            "response_length": response_length,
            "response_time_ms": response_time_ms
        }
        
        super().__init__(
            user_id=user_id,
            session_id=session_id,
            event_properties=event_properties,
            **kwargs
        )


# Minutes Events

class MinutesDeductedEvent(BaseAmplitudeEvent):
    """Событие списания минуты"""
    event_type: EventType = EventType.MINUTES_DEDUCTED
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        remaining_minutes: int,
        active_sessions_count: int,
        **kwargs
    ):
        event_properties = {
            "remaining_minutes": remaining_minutes,
            "active_sessions_count": active_sessions_count
        }
        
        super().__init__(
            user_id=user_id,
            session_id=session_id,
            event_properties=event_properties,
            **kwargs
        )


class ActivityWarningEvent(BaseAmplitudeEvent):
    """Событие предупреждения о неактивности"""
    event_type: EventType = EventType.ACTIVITY_WARNING_SENT
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        inactive_minutes: float,
        **kwargs
    ):
        event_properties = {
            "inactive_minutes": round(inactive_minutes, 2)
        }
        
        super().__init__(
            user_id=user_id,
            session_id=session_id,
            event_properties=event_properties,
            **kwargs
        )


# File Events

class ResumeUploadedEvent(BaseAmplitudeEvent):
    """Событие загрузки резюме"""
    event_type: EventType = EventType.RESUME_UPLOADED
    
    def __init__(
        self,
        user_id: str,
        file_size_kb: int,
        file_type: str,
        **kwargs
    ):
        event_properties = {
            "file_size_kb": file_size_kb,
            "file_type": file_type
        }
        
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            **kwargs
        )


# Error Events

class ErrorEvent(BaseAmplitudeEvent):
    """Базовое событие ошибки"""
    
    def __init__(
        self,
        user_id: str,
        event_type: EventType,
        error_type: str,
        error_message: str,
        session_id: Optional[int] = None,
        **kwargs
    ):
        event_properties = {
            "error_type": error_type,
            "error_message": error_message[:500]  # Обрезаем длинные сообщения
        }
        
        super().__init__(
            user_id=user_id,
            event_type=event_type,
            session_id=session_id,
            event_properties=event_properties,
            **kwargs
        )


class WebSocketDisconnectEvent(BaseAmplitudeEvent):
    """Событие отключения WebSocket"""
    event_type: EventType = EventType.WEBSOCKET_ERROR
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        connection_type: str,
        error_message: str = "",
        connection_duration_seconds: Optional[float] = None,
        **kwargs
    ):
        event_properties = {
            "connection_type": connection_type,
            "error_message": error_message[:200] if error_message else ""
        }
        if connection_duration_seconds is not None:
            event_properties["connection_duration_seconds"] = round(connection_duration_seconds, 2)
        
        super().__init__(
            user_id=user_id,
            session_id=session_id,
            event_properties=event_properties,
            **kwargs
        )


# Additional Auth Events

class PasswordChangedEvent(BaseAmplitudeEvent):
    """Событие смены пароля"""
    event_type: EventType = EventType.PASSWORD_CHANGED
    
    def __init__(
        self,
        user_id: str,
        **kwargs
    ):
        super().__init__(
            user_id=user_id,
            event_properties={},
            **kwargs
        )


class AccountDeletedEvent(BaseAmplitudeEvent):
    """Событие удаления аккаунта"""
    event_type: EventType = EventType.ACCOUNT_DELETED
    
    def __init__(
        self,
        user_id: str,
        deletion_reason: str = "user_request",
        **kwargs
    ):
        event_properties = {
            "deletion_reason": deletion_reason
        }
        
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            **kwargs
        )


class AccountRecoveredEvent(BaseAmplitudeEvent):
    """Событие восстановления аккаунта"""
    event_type: EventType = EventType.ACCOUNT_RECOVERED
    
    def __init__(
        self,
        user_id: str,
        recovery_method: str = "email",
        **kwargs
    ):
        event_properties = {
            "recovery_method": recovery_method
        }
        
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            **kwargs
        )


# System Testing Events

class SystemTestEvent(BaseAmplitudeEvent):
    """Событие тестирования системы"""
    event_type: EventType = EventType.SYSTEM_TEST
    
    def __init__(
        self,
        user_id: str,
        test_type: str = "admin_panel",
        test_details: Optional[Dict[str, Any]] = None,
        **kwargs
    ):
        event_properties = {
            "test_type": test_type,
            "test_details": test_details or {}
        }
        
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            **kwargs
        )


# New High Priority Events for Beta Testing

class ProfileUpdatedEvent(BaseAmplitudeEvent):
    """Событие обновления профиля пользователя"""
    event_type: EventType = EventType.PROFILE_UPDATED
    
    def __init__(
        self,
        user_id: str,
        updated_fields: List[str],
        profile_completion_percentage: Optional[float] = None,
        **kwargs
    ):
        event_properties = {
            "updated_fields": updated_fields,
            "fields_count": len(updated_fields),
            "profile_completion_percentage": profile_completion_percentage
        }
        
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            **kwargs
        )


class ResumeReplacedEvent(BaseAmplitudeEvent):
    """Событие замены резюме"""
    event_type: EventType = EventType.RESUME_REPLACED
    
    def __init__(
        self,
        user_id: str,
        file_size: int,
        file_type: str,
        previous_resume_existed: bool = False,
        **kwargs
    ):
        event_properties = {
            "file_size_mb": round(file_size / (1024 * 1024), 2),
            "file_type": file_type,
            "previous_resume_existed": previous_resume_existed
        }
        
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            **kwargs
        )


class ResumeDeletedEvent(BaseAmplitudeEvent):
    """Событие удаления резюме"""
    event_type: EventType = EventType.RESUME_DELETED
    
    def __init__(
        self,
        user_id: str,
        file_type: str,
        file_size: int,
        **kwargs
    ):
        event_properties = {
            "file_type": file_type,
            "file_size_mb": round(file_size / (1024 * 1024), 2)
        }
        
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            **kwargs
        )


class SessionClosedEvent(BaseAmplitudeEvent):
    """Событие закрытия сессии интервью"""
    event_type: EventType = EventType.SESSION_CLOSED
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        duration_minutes: float,
        close_reason: str = "user_action",
        messages_count: int = 0,
        **kwargs
    ):
        event_properties = {
            "session_id": session_id,
            "duration_minutes": round(duration_minutes, 2),
            "close_reason": close_reason,
            "messages_count": messages_count,
            "session_completed": close_reason == "user_action"
        }
        
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            **kwargs
        )


class SessionHistoryViewedEvent(BaseAmplitudeEvent):
    """Событие просмотра истории сессий"""
    event_type: EventType = EventType.SESSION_HISTORY_VIEWED
    
    def __init__(
        self,
        user_id: str,
        total_sessions: int,
        **kwargs
    ):
        event_properties = {
            "total_sessions": total_sessions
        }
        
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            **kwargs
        )


class SessionAnalysisViewedEvent(BaseAmplitudeEvent):
    """Событие открытия анализа конкретной сессии"""
    event_type: EventType = EventType.SESSION_ANALYSIS_VIEWED
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        time_since_session_completed: Optional[float] = None,
        **kwargs
    ):
        event_properties = {
            "session_id": session_id,
            "time_since_completion_hours": round(time_since_session_completed / 3600, 2) if time_since_session_completed else None
        }
        
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            **kwargs
        )


class SessionReopenedEvent(BaseAmplitudeEvent):
    """Событие возобновления прерванной сессии"""
    event_type: EventType = EventType.SESSION_REOPENED
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        time_since_closed: float,
        gemini_restored: bool = False,
        **kwargs
    ):
        event_properties = {
            "session_id": session_id,
            "time_since_closed_hours": round(time_since_closed / 3600, 2),
            "gemini_restored": gemini_restored
        }
        
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            **kwargs
        )


class CandidateTranscriptionStartedEvent(BaseAmplitudeEvent):
    """Событие запуска записи микрофона кандидата"""
    event_type: EventType = EventType.CANDIDATE_TRANSCRIPTION_STARTED
    
    def __init__(
        self,
        user_id: str,
        session_id: int,
        **kwargs
    ):
        event_properties = {
            "session_id": session_id
        }
        
        super().__init__(
            user_id=user_id,
            event_properties=event_properties,
            **kwargs
        )
