"""
CSRF (Cross-Site Request Forgery) Manager для защиты API endpoints.

Обеспечивает:
- Генерацию криптографически стойких CSRF токенов
- Разделение токенов для авторизованных и анонимных пользователей
- Валидацию токенов с проверкой времени жизни
- Rate limiting для предотвращения атак
- IP-привязку для анонимных токенов
"""
import secrets
import time
import uuid
from typing import Dict, Any, Optional, Tuple
from dataclasses import dataclass
from enum import Enum

from app.redis_client import get_csrf_store, CSRFTokenStore
from app.config import get_csrf_config
from app.logging_config import logger


class CSRFTokenType(str, Enum):
    """Типы CSRF токенов"""
    USER = "user"          # Для авторизованных пользователей
    ANONYMOUS = "anonymous" # Для анонимных пользователей (логин/регистрация)


@dataclass
class CSRFToken:
    """Структура CSRF токена"""
    token: str
    token_type: CSRFTokenType
    expires_at: int
    created_at: int
    user_guid: Optional[str] = None
    session_id: Optional[str] = None
    ip_address: Optional[str] = None


@dataclass 
class CSRFValidationResult:
    """Результат валидации CSRF токена"""
    is_valid: bool
    error_code: Optional[str] = None
    error_message: Optional[str] = None
    token_data: Optional[Dict[str, Any]] = None


class CSRFError(Exception):
    """Базовый класс ошибок CSRF"""
    def __init__(self, code: str, message: str):
        self.code = code
        self.message = message
        super().__init__(f"{code}: {message}")


class CSRFTokenMissing(CSRFError):
    """CSRF токен отсутствует"""
    def __init__(self):
        super().__init__("CSRF_TOKEN_MISSING", "Для данной операции требуется CSRF токен")


class CSRFTokenInvalid(CSRFError):
    """CSRF токен невалидный"""
    def __init__(self):
        super().__init__("CSRF_TOKEN_INVALID", "Невалидный или истекший CSRF токен")


class CSRFTokenMismatch(CSRFError):
    """CSRF токен не соответствует пользователю/сессии"""
    def __init__(self):
        super().__init__("CSRF_TOKEN_MISMATCH", "CSRF токен не соответствует пользовательской сессии")


class CSRFRateLimitExceeded(CSRFError):
    """Превышен лимит запросов"""
    def __init__(self, limit_type: str):
        super().__init__("CSRF_RATE_LIMIT_EXCEEDED", f"Превышен лимит {limit_type}")


class CSRFManager:
    """
    Менеджер CSRF токенов с поддержкой авторизованных и анонимных пользователей
    """
    
    def __init__(self):
        self.config = get_csrf_config()
        self.store: CSRFTokenStore = get_csrf_store()
        
        # Префиксы для rate limiting
        self.rate_limit_prefix = "csrf_rate"
    
    def _generate_secure_token(self, length: int = 32) -> str:
        """
        Генерация криптографически стойкого токена
        
        Args:
            length: Длина токена в байтах (по умолчанию 32 байта = 256 бит)
            
        Returns:
            Hex-строка токена
        """
        return secrets.token_hex(length)
    
    def _get_current_timestamp(self) -> int:
        """Получение текущего Unix timestamp"""
        return int(time.time())
    
    def _is_expired(self, expires_at: int) -> bool:
        """Проверка истечения срока действия токена"""
        return self._get_current_timestamp() > expires_at
    
    def _check_rate_limit(self, identifier: str, limit_type: str, limit: int, window: int) -> bool:
        """
        Проверка rate limit для генерации или валидации токенов
        
        Args:
            identifier: Идентификатор (user_guid или IP)
            limit_type: Тип лимита (generation, validation)
            limit: Максимальное количество запросов
            window: Временное окно в секундах
            
        Returns:
            True если лимит не превышен
        """
        try:
            redis_client = self.store.redis
            key = f"{self.rate_limit_prefix}:{limit_type}:{identifier}"
            
            current_count = redis_client.incr(key)
            if current_count == 1:
                # Первый запрос в окне - устанавливаем TTL
                redis_client.expire(key, window)
            
            if current_count > limit:
                logger.warning(f"Rate limit exceeded for {identifier}: {current_count}/{limit} in {window}s")
                return False
                
            return True
            
        except Exception as e:
            logger.error(f"Ошибка проверки rate limit: {e}")
            # В случае ошибки Redis разрешаем запрос (fail open)
            return True
    
    def generate_user_token(self, user_guid: str, ip_address: Optional[str] = None) -> CSRFToken:
        """
        Генерация CSRF токена для авторизованного пользователя
        
        Args:
            user_guid: GUID пользователя
            ip_address: IP адрес для логирования (опционально)
            
        Returns:
            Объект CSRFToken
            
        Raises:
            CSRFRateLimitExceeded: При превышении лимита запросов
        """
        if not self.config.enabled:
            logger.warning("CSRF защита отключена")
        
        # Проверяем rate limit
        if not self._check_rate_limit(
            user_guid, 
            "generation", 
            self.config.rate_limit_per_minute,
            60
        ):
            raise CSRFRateLimitExceeded("генерации токенов")
        
        # Генерируем токен
        token_value = self._generate_secure_token()
        current_time = self._get_current_timestamp()
        expires_at = current_time + self.config.token_lifetime
        
        token = CSRFToken(
            token=token_value,
            token_type=CSRFTokenType.USER,
            expires_at=expires_at,
            created_at=current_time,
            user_guid=user_guid,
            ip_address=ip_address
        )
        
        # Сохраняем в Redis
        token_data = {
            "token": token_value,
            "type": token.token_type.value,
            "expires_at": expires_at,
            "created_at": current_time,
            "user_guid": user_guid,
            "ip_address": ip_address
        }
        
        success = self.store.save_user_token(user_guid, token_data, self.config.token_lifetime)
        if not success:
            logger.error(f"Ошибка сохранения CSRF токена для пользователя {user_guid}")
            raise CSRFError("CSRF_STORAGE_ERROR", "Ошибка сохранения CSRF токена")
        
        logger.info(f"Сгенерирован CSRF токен для пользователя {user_guid}")
        logger.info(f"[CSRF] New token (first 20 chars): {token_value[:20]}... expires in {self.config.token_lifetime}s")
        return token
    
    def generate_anonymous_token(self, session_id: Optional[str] = None, ip_address: Optional[str] = None) -> Tuple[CSRFToken, str]:
        """
        Генерация CSRF токена для анонимного пользователя
        
        Args:
            session_id: ID сессии (если None - генерируется новый)
            ip_address: IP адрес для привязки токена
            
        Returns:
            Кортеж (CSRFToken, session_id)
            
        Raises:
            CSRFRateLimitExceeded: При превышении лимита запросов
        """
        if not self.config.enabled:
            logger.warning("CSRF защита отключена")
        
        # Генерируем session_id если не передан
        if not session_id:
            session_id = str(uuid.uuid4())
        
        # Проверяем rate limit по IP (если есть) или по session_id
        rate_limit_key = ip_address or session_id
        if not self._check_rate_limit(
            rate_limit_key,
            "generation",
            self.config.rate_limit_per_minute,
            60
        ):
            raise CSRFRateLimitExceeded("генерации токенов")
        
        # Генерируем токен
        token_value = self._generate_secure_token()
        current_time = self._get_current_timestamp()
        expires_at = current_time + self.config.anonymous_token_lifetime
        
        token = CSRFToken(
            token=token_value,
            token_type=CSRFTokenType.ANONYMOUS,
            expires_at=expires_at,
            created_at=current_time,
            session_id=session_id,
            ip_address=ip_address
        )
        
        # Сохраняем в Redis
        token_data = {
            "token": token_value,
            "type": token.token_type.value,
            "expires_at": expires_at,
            "created_at": current_time,
            "session_id": session_id,
            "ip_address": ip_address
        }
        
        success = self.store.save_anonymous_token(session_id, token_data, self.config.anonymous_token_lifetime)
        if not success:
            logger.error(f"Ошибка сохранения анонимного CSRF токена {session_id}")
            raise CSRFError("CSRF_STORAGE_ERROR", "Ошибка сохранения CSRF токена")
        
        logger.info(f"Сгенерирован анонимный CSRF токен {session_id} для IP {ip_address}")
        return token, session_id
    
    def validate_user_token(self, user_guid: str, provided_token: str, ip_address: Optional[str] = None) -> CSRFValidationResult:
        """
        Валидация CSRF токена авторизованного пользователя
        
        Args:
            user_guid: GUID пользователя
            provided_token: Предоставленный токен
            ip_address: IP адрес для rate limiting
            
        Returns:
            Результат валидации
        """
        try:
            # Rate limiting
            rate_limit_key = ip_address or user_guid
            if not self._check_rate_limit(
                rate_limit_key,
                "validation",
                self.config.rate_limit_validation_per_hour,
                3600
            ):
                return CSRFValidationResult(
                    is_valid=False,
                    error_code="CSRF_RATE_LIMIT_EXCEEDED",
                    error_message="Превышен лимит валидации токенов"
                )
            
            # Получаем сохраненный токен
            stored_token_data = self.store.get_user_token(user_guid)
            if not stored_token_data:
                return CSRFValidationResult(
                    is_valid=False,
                    error_code="CSRF_TOKEN_NOT_FOUND",
                    error_message="CSRF токен не найден"
                )
            
            # Проверяем срок действия
            if self._is_expired(stored_token_data.get("expires_at", 0)):
                # Удаляем истекший токен
                self.store.delete_user_token(user_guid)
                return CSRFValidationResult(
                    is_valid=False,
                    error_code="CSRF_TOKEN_EXPIRED",
                    error_message="CSRF токен истек"
                )
            
            # Сравниваем токены
            stored_token = stored_token_data.get("token")
            if not secrets.compare_digest(str(provided_token), str(stored_token)):
                logger.warning(f"[CSRF] Token mismatch for user {user_guid}")
                logger.warning(f"[CSRF] Provided token (first 20 chars): {provided_token[:20]}...")
                logger.warning(f"[CSRF] Stored token (first 20 chars): {stored_token[:20]}...")
                logger.warning(f"[CSRF] Token created at: {stored_token_data.get('created_at')}, expires at: {stored_token_data.get('expires_at')}")
                return CSRFValidationResult(
                    is_valid=False,
                    error_code="CSRF_TOKEN_MISMATCH",
                    error_message="CSRF токен не соответствует сохраненному"
                )
            
            logger.info(f"CSRF токен успешно валидирован для пользователя {user_guid}")
            return CSRFValidationResult(
                is_valid=True,
                token_data=stored_token_data
            )
            
        except Exception as e:
            logger.error(f"Ошибка валидации CSRF токена: {e}")
            return CSRFValidationResult(
                is_valid=False,
                error_code="CSRF_VALIDATION_ERROR",
                error_message="Внутренняя ошибка валидации"
            )
    
    def validate_anonymous_token(self, session_id: str, provided_token: str, ip_address: Optional[str] = None) -> CSRFValidationResult:
        """
        Валидация анонимного CSRF токена
        
        Args:
            session_id: ID анонимной сессии
            provided_token: Предоставленный токен
            ip_address: IP адрес для проверки привязки
            
        Returns:
            Результат валидации
        """
        try:
            # Rate limiting
            rate_limit_key = ip_address or session_id
            if not self._check_rate_limit(
                rate_limit_key,
                "validation",
                self.config.rate_limit_validation_per_hour,
                3600
            ):
                return CSRFValidationResult(
                    is_valid=False,
                    error_code="CSRF_RATE_LIMIT_EXCEEDED",
                    error_message="Превышен лимит валидации токенов"
                )
            
            # Получаем сохраненный токен
            stored_token_data = self.store.get_anonymous_token(session_id)
            if not stored_token_data:
                return CSRFValidationResult(
                    is_valid=False,
                    error_code="CSRF_TOKEN_NOT_FOUND",
                    error_message="CSRF токен не найден"
                )
            
            # Проверяем срок действия
            if self._is_expired(stored_token_data.get("expires_at", 0)):
                # Удаляем истекший токен
                self.store.delete_anonymous_token(session_id)
                return CSRFValidationResult(
                    is_valid=False,
                    error_code="CSRF_TOKEN_EXPIRED",
                    error_message="CSRF токен истек"
                )
            
            # Проверяем IP адрес (если был сохранен)
            stored_ip = stored_token_data.get("ip_address")
            if stored_ip and ip_address and stored_ip != ip_address:
                logger.warning(f"IP адрес не соответствует для сессии {session_id}: {stored_ip} != {ip_address}")
                return CSRFValidationResult(
                    is_valid=False,
                    error_code="CSRF_IP_MISMATCH",
                    error_message="IP адрес не соответствует сохраненному"
                )
            
            # Сравниваем токены
            stored_token = stored_token_data.get("token")
            if not secrets.compare_digest(str(provided_token), str(stored_token)):
                return CSRFValidationResult(
                    is_valid=False,
                    error_code="CSRF_TOKEN_MISMATCH",
                    error_message="CSRF токен не соответствует сохраненному"
                )
            
            logger.info(f"Анонимный CSRF токен успешно валидирован для сессии {session_id}")
            return CSRFValidationResult(
                is_valid=True,
                token_data=stored_token_data
            )
            
        except Exception as e:
            logger.error(f"Ошибка валидации анонимного CSRF токена: {e}")
            return CSRFValidationResult(
                is_valid=False,
                error_code="CSRF_VALIDATION_ERROR",
                error_message="Внутренняя ошибка валидации"
            )
    
    def cleanup_anonymous_session(self, session_id: str) -> bool:
        """
        Очистка анонимной сессии после успешного логина
        
        Args:
            session_id: ID сессии для удаления
            
        Returns:
            True если токен был удален успешно
        """
        try:
            success = self.store.delete_anonymous_token(session_id)
            if success:
                logger.info(f"Анонимная сессия {session_id} очищена после логина")
            return success
        except Exception as e:
            logger.error(f"Ошибка очистки анонимной сессии {session_id}: {e}")
            return False
    
    def cleanup_user_token(self, user_guid: str) -> bool:
        """
        Очистка пользовательского токена (например, при логауте)
        
        Args:
            user_guid: GUID пользователя
            
        Returns:
            True если токен был удален успешно
        """
        try:
            success = self.store.delete_user_token(user_guid)
            if success:
                logger.info(f"CSRF токен пользователя {user_guid} очищен")
            return success
        except Exception as e:
            logger.error(f"Ошибка очистки CSRF токена пользователя {user_guid}: {e}")
            return False
    
    def cleanup_expired_tokens(self) -> Dict[str, int]:
        """
        Очистка истекших токенов (для фоновой задачи)
        
        Returns:
            Статистика очистки
        """
        stats = {
            "user_tokens_cleaned": 0,
            "anonymous_tokens_cleaned": 0,
            "errors": 0
        }
        
        try:
            redis_client = self.store.redis
            
            # Очищаем пользовательские токены
            user_keys = list(redis_client.scan_iter(match="csrf:*"))
            for key in user_keys:
                if key.startswith("csrf:anon:"):
                    continue  # Пропускаем анонимные
                    
                try:
                    ttl = redis_client.ttl(key)
                    if ttl == -2:  # Ключ не существует
                        stats["user_tokens_cleaned"] += 1
                    elif ttl == -1:  # Ключ без TTL - удаляем
                        redis_client.delete(key)
                        stats["user_tokens_cleaned"] += 1
                except Exception as e:
                    logger.error(f"Ошибка очистки ключа {key}: {e}")
                    stats["errors"] += 1
            
            # Очищаем анонимные токены
            anon_keys = list(redis_client.scan_iter(match="csrf:anon:*"))
            for key in anon_keys:
                try:
                    ttl = redis_client.ttl(key)
                    if ttl == -2:  # Ключ не существует
                        stats["anonymous_tokens_cleaned"] += 1
                    elif ttl == -1:  # Ключ без TTL - удаляем
                        redis_client.delete(key)
                        stats["anonymous_tokens_cleaned"] += 1
                except Exception as e:
                    logger.error(f"Ошибка очистки анонимного ключа {key}: {e}")
                    stats["errors"] += 1
            
            logger.info(f"Очистка CSRF токенов завершена: {stats}")
            return stats
            
        except Exception as e:
            logger.error(f"Ошибка очистки истекших токенов: {e}")
            stats["errors"] += 1
            return stats
    
    def get_statistics(self) -> Dict[str, Any]:
        """
        Получение статистики CSRF системы
        
        Returns:
            Словарь со статистикой
        """
        try:
            redis_client = self.store.redis
            
            user_tokens = len(list(redis_client.scan_iter(match="csrf:*", count=1000)))
            anonymous_tokens = len(list(redis_client.scan_iter(match="csrf:anon:*", count=1000)))
            total_tokens = user_tokens + anonymous_tokens - anonymous_tokens  # Корректируем подсчет
            anonymous_tokens = len(list(redis_client.scan_iter(match="csrf:anon:*", count=1000)))
            user_tokens = total_tokens - anonymous_tokens
            
            return {
                "enabled": self.config.enabled,
                "total_tokens": total_tokens,
                "user_tokens": user_tokens,
                "anonymous_tokens": anonymous_tokens,
                "token_lifetime": self.config.token_lifetime,
                "anonymous_token_lifetime": self.config.anonymous_token_lifetime,
                "rate_limits": {
                    "generation_per_minute": self.config.rate_limit_per_minute,
                    "validation_per_hour": self.config.rate_limit_validation_per_hour
                }
            }
            
        except Exception as e:
            logger.error(f"Ошибка получения статистики CSRF: {e}")
            return {"error": str(e)}


# Глобальный экземпляр CSRF менеджера
csrf_manager = CSRFManager()


def get_csrf_manager() -> CSRFManager:
    """Получение глобального экземпляра CSRF менеджера"""
    return csrf_manager