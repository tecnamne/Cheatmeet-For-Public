from typing import Dict, Any, Optional, List, Callable
from datetime import datetime
from enum import Enum
import logging
from app.email_service import email_service
from app.schemas import EmailEventData, EmailStatus
from app.db import get_db
from app.models import User

logger = logging.getLogger(__name__)

class EmailEventType(str, Enum):
    """Типы email-событий"""
    USER_REGISTERED = "user_registered"
    PASSWORD_CHANGED = "password_changed"
    PASSWORD_RESET_REQUESTED = "password_reset_requested"
    EMAIL_VERIFICATION_REQUESTED = "email_verification_requested"
    SESSION_STARTED = "session_started"
    SESSION_COMPLETED = "session_completed"
    SUBSCRIPTION_CHANGED = "subscription_changed"

class EmailEventManager:
    """Менеджер для обработки email-событий"""
    
    def __init__(self):
        self.handlers: Dict[EmailEventType, List[Callable]] = {}
        self.email_history: List[EmailStatus] = []
        self._register_default_handlers()
    
    def _register_default_handlers(self):
        """Регистрация стандартных обработчиков событий"""
        self.register_handler(EmailEventType.USER_REGISTERED, self._handle_user_registered)
        self.register_handler(EmailEventType.PASSWORD_CHANGED, self._handle_password_changed)
        self.register_handler(EmailEventType.PASSWORD_RESET_REQUESTED, self._handle_password_reset)
        self.register_handler(EmailEventType.EMAIL_VERIFICATION_REQUESTED, self._handle_email_verification)
    
    def register_handler(self, event_type: EmailEventType, handler: Callable):
        """Регистрация обработчика для типа события"""
        if event_type not in self.handlers:
            self.handlers[event_type] = []
        self.handlers[event_type].append(handler)
    
    def trigger_event(self, event_type: EmailEventType, data: Dict[str, Any]) -> List[EmailStatus]:
        """Запуск события и выполнение всех связанных обработчиков"""
        logger.info(f"Triggering email event: {event_type} with data: {data}")
        
        results = []
        if event_type in self.handlers:
            for handler in self.handlers[event_type]:
                try:
                    result = handler(data)
                    if result:
                        results.append(result)
                        self.email_history.append(result)
                except Exception as e:
                    logger.error(f"Error in email handler for {event_type}: {str(e)}")
                    # Создаем запись об ошибке
                    error_result = EmailStatus(
                        id=0,
                        to_email=data.get('user_email', 'unknown'),
                        subject=f"Failed to send {event_type}",
                        success=False,
                        sent_at=datetime.now(),
                        response_data=str(e)
                    )
                    results.append(error_result)
                    self.email_history.append(error_result)
        
        return results
    
    def _handle_user_registered(self, data: Dict[str, Any]) -> Optional[EmailStatus]:
        """Обработчик события регистрации пользователя"""
        user_email = data.get('user_email')
        user_name = data.get('user_name')
        user_id = data.get('user_id')
        
        if not user_email or not user_name:
            logger.error("Missing required data for user registration email")
            return None
        
        # Создаем токен удаления аккаунта если передан user_id
        delete_token = None
        if user_id:
            try:
                from app.auth import create_email_delete_token
                db = next(get_db())
                try:
                    delete_token = create_email_delete_token(user_id, db)
                    logger.info(f"Created delete token for user {user_id}: {delete_token}")
                finally:
                    db.close()
            except Exception as e:
                logger.warning(f"Failed to create delete token for user {user_id}: {e}")
        
        return email_service.send_welcome_email(user_email, user_name, delete_token)
    
    def _handle_password_changed(self, data: Dict[str, Any]) -> Optional[EmailStatus]:
        """Обработчик события смены пароля"""
        user_email = data.get('user_email')
        user_name = data.get('user_name')
        
        if not user_email or not user_name:
            logger.error("Missing required data for password change email")
            return None
        
        return email_service.send_password_changed_email(user_email, user_name)
    
    def _handle_password_reset(self, data: Dict[str, Any]) -> Optional[EmailStatus]:
        """Обработчик события запроса сброса пароля"""
        user_email = data.get('user_email')
        user_name = data.get('user_name')
        reset_token = data.get('reset_token')
        
        if not user_email or not user_name or not reset_token:
            logger.error("Missing required data for password reset email")
            return None
        
        return email_service.send_password_reset_email(user_email, user_name, reset_token)
    
    def _handle_email_verification(self, data: Dict[str, Any]) -> Optional[EmailStatus]:
        """Обработчик события запроса подтверждения email"""
        user_email = data.get('user_email')
        user_name = data.get('user_name')
        verification_token = data.get('verification_token')
        
        if not user_email or not user_name or not verification_token:
            logger.error("Missing required data for email verification")
            return None
        
        return email_service.send_email_verification(user_email, user_name, verification_token)
    
    def get_email_history(self, limit: int = 100) -> List[EmailStatus]:
        """Получение истории отправленных email"""
        return self.email_history[-limit:]
    
    def get_email_stats(self) -> Dict[str, Any]:
        """Получение статистики отправки email"""
        total_emails = len(self.email_history)
        successful_emails = sum(1 for email in self.email_history if email.success)
        failed_emails = total_emails - successful_emails
        
        return {
            "total_emails": total_emails,
            "successful_emails": successful_emails,
            "failed_emails": failed_emails,
            "success_rate": (successful_emails / total_emails * 100) if total_emails > 0 else 0
        }

# Singleton instance
email_event_manager = EmailEventManager()

# Convenience functions для легкого использования
def send_welcome_email(user_email: str, user_name: str, user_id: int = None) -> List[EmailStatus]:
    """Отправка приветственного email"""
    return email_event_manager.trigger_event(
        EmailEventType.USER_REGISTERED,
        {
            'user_email': user_email,
            'user_name': user_name,
            'user_id': user_id
        }
    )

def send_password_changed_email(user_email: str, user_name: str) -> List[EmailStatus]:
    """Отправка уведомления о смене пароля"""
    return email_event_manager.trigger_event(
        EmailEventType.PASSWORD_CHANGED,
        {
            'user_email': user_email,
            'user_name': user_name
        }
    )

def send_password_reset_email(user_email: str, user_name: str, reset_token: str) -> List[EmailStatus]:
    """Отправка письма для сброса пароля"""
    return email_event_manager.trigger_event(
        EmailEventType.PASSWORD_RESET_REQUESTED,
        {
            'user_email': user_email,
            'user_name': user_name,
            'reset_token': reset_token
        }
    )

def send_email_verification(user_email: str, user_name: str, verification_token: str) -> List[EmailStatus]:
    """Отправка письма для подтверждения email"""
    return email_event_manager.trigger_event(
        EmailEventType.EMAIL_VERIFICATION_REQUESTED,
        {
            'user_email': user_email,
            'user_name': user_name,
            'verification_token': verification_token
        }
    )
