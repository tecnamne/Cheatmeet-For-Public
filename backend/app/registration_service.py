"""
Сервис для управления лимитами регистрации
"""

from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from app.models import User
from app.schemas import RegistrationLimitInfo, RegistrationLimitReached
from app.utils import get_registration_limit_config
from app.sentry_config import capture_registration_error
import logging

logger = logging.getLogger(__name__)


class RegistrationLimitService:
    """Сервис для управления лимитами регистрации"""
    
    def __init__(self, db: Session):
        self.db = db
        self.config = get_registration_limit_config()
    
    def check_registration_limit(self) -> tuple[bool, RegistrationLimitInfo]:
        """
        Проверка лимита регистрации на основе новых пользователей с limits=True
        
        Returns:
            tuple: (можно_авторизоваться, информация_о_лимите)
        """
        try:
            # Получаем дату 30 дней назад
            limit_date = datetime.utcnow() - timedelta(days=self.config["period_days"])
            
            # Считаем количество пользователей с limits=True за последние 30 дней
            # (исключаем существующих пользователей, которые были до внедрения новой логики)
            current_registrations = self.db.query(User).filter(
                User.created_at >= limit_date,
                User.limits == True
            ).count()
            
            limit = self.config["limit"]
            remaining = max(0, limit - current_registrations)
            limit_reached = current_registrations >= limit
            
            limit_info = RegistrationLimitInfo(
                current_registrations=current_registrations,
                limit=limit,
                remaining=remaining,
                limit_reached=limit_reached,
                contact_email=self.config["contact_email"]
            )
            
            return not limit_reached, limit_info
            
        except Exception as e:
            logger.error(f"Ошибка при проверке лимита регистрации: {str(e)}")
            capture_registration_error(e, {
                "action": "check_registration_limit",
                "error": str(e)
            })
            # В случае ошибки разрешаем авторизацию
            return True, RegistrationLimitInfo(
                current_registrations=0,
                limit=self.config["limit"],
                remaining=self.config["limit"],
                limit_reached=False,
                contact_email=self.config["contact_email"]
            )
    
    def get_registration_stats(self) -> dict:
        """
        Получить статистику регистраций для админки
        
        Returns:
            dict: Статистика регистраций
        """
        try:
            # Текущий период (30 дней)
            limit_date = datetime.utcnow() - timedelta(days=self.config["period_days"])
            current_period_count = self.db.query(User).filter(
                User.created_at >= limit_date,
                User.limits == True
            ).count()
            
            # Всего пользователей с limits=True
            total_allowed_registrations = self.db.query(User).filter(
                User.limits == True
            ).count()
            
            # Всего пользователей с limits=False (в очереди)
            total_pending_registrations = self.db.query(User).filter(
                User.limits == False
            ).count()
            
            # Регистрации за последние 7 дней (с limits=True)
            week_ago = datetime.utcnow() - timedelta(days=7)
            week_registrations = self.db.query(User).filter(
                User.created_at >= week_ago,
                User.limits == True
            ).count()
            
            # Регистрации за сегодня (с limits=True)
            today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
            today_registrations = self.db.query(User).filter(
                User.created_at >= today_start,
                User.limits == True
            ).count()
            
            # Последние 10 пользователей с limits=True
            recent_allowed = self.db.query(User).filter(
                User.limits == True
            ).order_by(desc(User.created_at)).limit(10).all()
            
            # Последние 10 пользователей с limits=False
            recent_pending = self.db.query(User).filter(
                User.limits == False
            ).order_by(desc(User.created_at)).limit(10).all()
            
            return {
                "current_period": {
                    "count": current_period_count,
                    "limit": self.config["limit"],
                    "remaining": max(0, self.config["limit"] - current_period_count),
                    "period_days": self.config["period_days"]
                },
                "totals": {
                    "allowed_users": total_allowed_registrations,
                    "pending_users": total_pending_registrations,
                    "week_registrations": week_registrations,
                    "today_registrations": today_registrations
                },
                "recent_allowed": [
                    {
                        "email": reg.email,
                        "name": reg.name,
                        "registered_at": reg.created_at.isoformat(),
                        "limits": reg.limits
                    } for reg in recent_allowed
                ],
                "recent_pending": [
                    {
                        "email": reg.email,
                        "name": reg.name,
                        "registered_at": reg.created_at.isoformat(),
                        "limits": reg.limits
                    } for reg in recent_pending
                ],
                "config": self.config
            }
            
        except Exception as e:
            logger.error(f"Ошибка при получении статистики регистраций: {str(e)}")
            capture_registration_error(e, {
                "action": "get_registration_stats",
                "error": str(e)
            })
            return {
                "error": f"Ошибка при получении статистики: {str(e)}",
                "config": self.config
            }
    
    def get_limit_reached_response(self, limit_info: RegistrationLimitInfo) -> RegistrationLimitReached:
        """
        Создать ответ о превышении лимита регистрации
        
        Args:
            limit_info: Информация о текущем лимите
            
        Returns:
            RegistrationLimitReached: Ответ с информацией о превышении лимита
        """
        # Вычисляем через сколько дней появится место
        limit_date = datetime.utcnow() - timedelta(days=self.config["period_days"])
        
        # Находим самого старого пользователя с limits=True в текущем периоде
        oldest_in_period = self.db.query(User).filter(
            User.created_at >= limit_date,
            User.limits == True
        ).order_by(User.created_at).first()
        
        retry_after_days = 1  # По умолчанию через день
        if oldest_in_period:
            # Вычисляем когда самая старая регистрация выйдет из 30-дневного окна
            next_available = oldest_in_period.created_at + timedelta(days=self.config["period_days"])
            retry_after_days = max(1, (next_available - datetime.utcnow()).days)
        
        return RegistrationLimitReached(
            message=f"Превышен лимит регистраций ({limit_info.limit} за {self.config['period_days']} дней)",
            details=f"Текущих регистраций: {limit_info.current_registrations}/{limit_info.limit}",
            retry_after_days=retry_after_days,
            contact_email=self.config["contact_email"]
        )
