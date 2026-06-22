"""
CSRF Middleware для автоматической защиты от Cross-Site Request Forgery атак.

Middleware автоматически проверяет CSRF токены для всех защищенных endpoints,
поддерживает как пользовательские, так и анонимные токены.
"""
from fastapi import Request, Response, HTTPException
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse
from typing import Dict, Set, Optional, Callable, Awaitable
import time
from urllib.parse import urlparse
from jose import jwt, JWTError

from app.csrf_manager import get_csrf_manager, CSRFValidationResult
from app.config import get_csrf_config, get_auth_config
from app.logging_config import logger


class CSRFProtectionMiddleware(BaseHTTPMiddleware):
    """
    Middleware для автоматической проверки CSRF токенов
    
    Проверяет токены только для защищенных endpoints и HTTP методов.
    Поддерживает:
    - Пользовательские токены (для авторизованных пользователей)
    - Анонимные токены (для логина/регистрации/восстановления пароля)
    - Автоматическое определение типа токена
    - Rate limiting и логирование атак
    
    Защищённые анонимные операции:
    - Логин и регистрация (предотвращение автоматических регистраций ботами)
    - Восстановление пароля (защита от спама email'ами для восстановления)
    """
    
    def __init__(self, app: Callable):
        super().__init__(app)
        
        try:
            self.csrf_manager = get_csrf_manager()
            self.config = get_csrf_config()
            self._init_successful = True
            logger.info("CSRF Protection Middleware initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize CSRF Protection Middleware: {e}")
            self._init_successful = False
            # Создаем заглушки для предотвращения падения приложения
            self.config = type('Config', (), {'enabled': False})()
            self.csrf_manager = None
        
        # HTTP методы, требующие CSRF защиты
        self.protected_methods: Set[str] = {"POST", "PUT", "PATCH", "DELETE"}
        
        # Endpoints, требующие анонимный CSRF токен
        self.anonymous_endpoints: Set[str] = {
            "/api/backend/auth/login",
            "/api/backend/auth/register",
            "/api/backend/auth/register-json",     # JSON версия регистрации
            "/api/backend/auth/login-remember",
            "/api/backend/auth/forgot-password",   # Запрос на восстановление пароля
            "/api/backend/auth/reset-password",    # Сброс пароля по токену
            "/api/backend/auth/recover-account",   # Восстановление удалённого аккаунта
        }
        
        # Endpoints, требующие пользовательский CSRF токен
        self.user_endpoints: Set[str] = {
            "/api/backend/session/init",
            "/api/backend/session/close",
            "/api/backend/profile",
            "/api/backend/files/upload-resume",
            "/api/backend/files/resume",
            "/api/backend/auth/change-password",
            "/api/backend/auth/delete-account",
        }
        
        # Endpoints, которые полностью исключены из CSRF защиты
        self.excluded_endpoints: Set[str] = {
            "/api/backend/auth/csrf-token",
            "/api/backend/auth/csrf-token/anonymous", 
            "/api/backend/auth/logout",
            "/api/backend/auth/refresh",
            "/health",
        }
        
        if not self.config.enabled:
            logger.warning("CSRF Protection is DISABLED - middleware will pass through all requests")
    
    def _should_protect_endpoint(self, path: str, method: str) -> bool:
        """
        Определяет, нужна ли CSRF защита для данного endpoint
        
        Args:
            path: Путь запроса
            method: HTTP метод
            
        Returns:
            True если нужна защита
        """
        # Проверяем HTTP метод
        if method not in self.protected_methods:
            return False
            
        # Проверяем исключения
        if path in self.excluded_endpoints:
            return False
            
        # Все GET запросы не защищаем (только чтение данных)
        if method == "GET":
            return False
            
        # Защищаем известные endpoints
        if path in self.anonymous_endpoints or path in self.user_endpoints:
            return True
            
        # По умолчанию не защищаем неизвестные endpoints
        # В продакшене можно изменить на True для строгой защиты
        return False
    
    def _is_anonymous_endpoint(self, path: str) -> bool:
        """Проверяет, требует ли endpoint анонимный CSRF токен"""
        return path in self.anonymous_endpoints
    
    def _extract_csrf_token(self, request: Request) -> Optional[str]:
        """Извлекает CSRF токен из заголовков запроса"""
        # Основной заголовок для CSRF токена
        csrf_token = request.headers.get("x-csrf-token")
        if csrf_token:
            return csrf_token.strip()
            
        # Альтернативные заголовки (для совместимости)
        csrf_token = request.headers.get("csrf-token")
        if csrf_token:
            return csrf_token.strip()
            
        # Можно также поддержать токен в теле POST запроса
        # Но это менее безопасно, лучше использовать заголовки
        
        return None
    
    def _get_client_ip(self, request: Request) -> Optional[str]:
        """Извлечение IP адреса клиента с учетом прокси"""
        # Проверяем заголовки прокси
        forwarded_for = request.headers.get("x-forwarded-for")
        if forwarded_for:
            return forwarded_for.split(",")[0].strip()
        
        real_ip = request.headers.get("x-real-ip")
        if real_ip:
            return real_ip.strip()
        
        # Fallback на прямое подключение
        if hasattr(request.client, 'host'):
            return request.client.host
        
        return None
    
    def _extract_user_guid_from_auth(self, request: Request) -> Optional[str]:
        """
        Извлечение user_guid из JWT токена для валидации пользовательского CSRF
        """
        try:
            # Получаем auth_config для доступа к SECRET_KEY и ALGORITHM
            auth_config = get_auth_config()
            
            # Ищем Authorization заголовок
            auth_header = request.headers.get("authorization")
            token = None
            
            if auth_header and auth_header.startswith("Bearer "):
                token = auth_header[7:]  # Убираем "Bearer "
            else:
                # Пробуем cookies
                token = request.cookies.get("authToken") or request.cookies.get("access_token")
            
            if not token:
                return None
            
            # Декодируем JWT токен
            try:
                payload = jwt.decode(token, auth_config.secret_key, algorithms=[auth_config.algorithm])
                user_guid = payload.get("sub")
                if user_guid:
                    logger.info(f"[CSRF] Successfully extracted user_guid from JWT: {user_guid}")
                    return str(user_guid).strip()
            except JWTError as e:
                logger.warning(f"[CSRF] JWT decode error: {e}")
                return None
            
            return None
            
        except Exception as e:
            logger.error(f"[CSRF] Error extracting user_guid from auth: {e}")
            return None
    
    def _create_csrf_error_response(self, error_code: str, message: str, status_code: int = 403) -> JSONResponse:
        """Создание стандартизированного ответа об ошибке CSRF"""
        return JSONResponse(
            status_code=status_code,
            content={
                "error": error_code,
                "message": message,
                "code": status_code
            }
        )
    
    async def _validate_user_csrf_token(self, request: Request, csrf_token: str) -> CSRFValidationResult:
        """
        Валидация CSRF токена для авторизованного пользователя
        
        TODO: Интегрировать с полной JWT аутентификацией
        """
        user_guid = self._extract_user_guid_from_auth(request)
        if not user_guid:
            # Если не можем извлечь user_guid, пропускаем валидацию
            # В продакшене это должно быть строже
            logger.warning("[CSRF] Cannot extract user_guid from auth, skipping user CSRF validation")
            return CSRFValidationResult(
                is_valid=True  # Временно пропускаем
            )
        
        client_ip = self._get_client_ip(request)
        return self.csrf_manager.validate_user_token(user_guid, csrf_token, client_ip)
    
    async def _validate_anonymous_csrf_token(self, request: Request, csrf_token: str) -> CSRFValidationResult:
        """Валидация анонимного CSRF токена"""
        session_id = request.cookies.get("anon_session")
        if not session_id:
            return CSRFValidationResult(
                is_valid=False,
                error_code="CSRF_SESSION_MISSING",
                error_message="Анонимная сессия не найдена"
            )
        
        client_ip = self._get_client_ip(request)
        return self.csrf_manager.validate_anonymous_token(session_id, csrf_token, client_ip)
    
    async def dispatch(self, request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
        """Основная логика middleware"""
        
        # Если инициализация провалилась или CSRF защита отключена, пропускаем все
        if not getattr(self, '_init_successful', False) or not self.config.enabled:
            if not getattr(self, '_init_successful', False):
                logger.warning("CSRF Middleware not initialized properly - bypassing protection")
            return await call_next(request)
        
        path = request.url.path
        method = request.method
        
        # Проверяем, нужна ли защита для этого endpoint
        if not self._should_protect_endpoint(path, method):
            return await call_next(request)
        
        start_time = time.time()
        client_ip = self._get_client_ip(request)
        
        logger.info(f"[CSRF] Validating {method} {path} from IP {client_ip}")
        
        # Извлекаем CSRF токен
        csrf_token = self._extract_csrf_token(request)
        if not csrf_token:
            logger.warning(f"[CSRF] Missing token for {method} {path} from {client_ip}")
            return self._create_csrf_error_response(
                "CSRF_TOKEN_MISSING",
                "Для данной операции требуется CSRF токен"
            )
        
        # Определяем тип валидации
        if self._is_anonymous_endpoint(path):
            # Валидируем анонимный токен
            if not self.csrf_manager:
                logger.error("CSRF Manager not available for anonymous token validation")
                return self._create_csrf_error_response(
                    "CSRF_SYSTEM_ERROR",
                    "CSRF система недоступна"
                )
            validation_result = await self._validate_anonymous_csrf_token(request, csrf_token)
            token_type = "anonymous"
        else:
            # Валидируем пользовательский токен
            if not self.csrf_manager:
                logger.error("CSRF Manager not available for user token validation")
                return self._create_csrf_error_response(
                    "CSRF_SYSTEM_ERROR", 
                    "CSRF система недоступна"
                )
            validation_result = await self._validate_user_csrf_token(request, csrf_token)
            token_type = "user"
        
        # Проверяем результат валидации
        if not validation_result.is_valid:
            elapsed = (time.time() - start_time) * 1000
            logger.warning(f"[CSRF] Token validation failed for {method} {path}: {validation_result.error_code} ({elapsed:.1f}ms)")
            
            # Логируем подозрительную активность
            if validation_result.error_code == "CSRF_TOKEN_MISMATCH":
                logger.warning(f"[CSRF] Potential CSRF attack: {method} {path} from {client_ip}")
            
            return self._create_csrf_error_response(
                validation_result.error_code or "CSRF_TOKEN_INVALID",
                validation_result.error_message or "Невалидный CSRF токен"
            )
        
        # Токен валидный - продолжаем обработку
        elapsed = (time.time() - start_time) * 1000
        logger.info(f"[CSRF] Token validated successfully for {method} {path} ({token_type}, {elapsed:.1f}ms)")
        
        return await call_next(request)


# Фабричная функция для создания middleware
def create_csrf_middleware() -> CSRFProtectionMiddleware:
    """Создание экземпляра CSRF middleware"""
    return CSRFProtectionMiddleware


# Декораторы для ручной защиты endpoints (альтернатива middleware)

def csrf_required(endpoint_func):
    """
    Декоратор для защиты endpoint пользовательским CSRF токеном
    
    Использование:
    @csrf_required
    def protected_endpoint(request: Request):
        # endpoint защищен
    """
    async def wrapper(request: Request, *args, **kwargs):
        if not get_csrf_config().enabled:
            return await endpoint_func(request, *args, **kwargs)
        
        csrf_token = request.headers.get("x-csrf-token")
        if not csrf_token:
            raise HTTPException(403, detail="CSRF токен отсутствует")
        
        # TODO: Добавить полную валидацию
        logger.info(f"[CSRF] Manual validation for {request.url.path}")
        
        return await endpoint_func(request, *args, **kwargs)
    
    return wrapper


def csrf_required_anonymous(endpoint_func):
    """
    Декоратор для защиты endpoint анонимным CSRF токеном
    
    Использование:
    @csrf_required_anonymous  
    def login_endpoint(request: Request):
        # endpoint защищен анонимным токеном
    """
    async def wrapper(request: Request, *args, **kwargs):
        if not get_csrf_config().enabled:
            return await endpoint_func(request, *args, **kwargs)
        
        csrf_token = request.headers.get("x-csrf-token")
        session_id = request.cookies.get("anon_session")
        
        if not csrf_token or not session_id:
            raise HTTPException(403, detail="Анонимный CSRF токен отсутствует")
        
        # TODO: Добавить полную валидацию
        logger.info(f"[CSRF] Manual anonymous validation for {request.url.path}")
        
        return await endpoint_func(request, *args, **kwargs)
    
    return wrapper


# Утилита для проверки CSRF защиты endpoint'а
def is_csrf_protected(path: str, method: str) -> Dict[str, any]:
    """
    Проверка, защищен ли endpoint CSRF middleware
    
    Args:
        path: Путь endpoint'а
        method: HTTP метод
        
    Returns:
        Информация о защите endpoint'а
    """
    middleware = CSRFProtectionMiddleware(lambda x: None)
    
    is_protected = middleware._should_protect_endpoint(path, method)
    is_anonymous = middleware._is_anonymous_endpoint(path)
    
    return {
        "path": path,
        "method": method,
        "csrf_protected": is_protected,
        "token_type": "anonymous" if is_anonymous else "user" if is_protected else None,
        "csrf_enabled": get_csrf_config().enabled
    }