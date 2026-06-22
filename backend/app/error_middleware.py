"""
Middleware и Exception Handlers для централизованной обработки ошибок
"""
import time
from typing import Dict, Any
from fastapi import Request, HTTPException
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response
import logging

from app.error_handler import (
    error_handler, 
    AI Interview CopilotException, 
    ValidationError,
    ErrorCategory,
    ErrorSeverity
)

logger = logging.getLogger(__name__)


class ErrorHandlingMiddleware(BaseHTTPMiddleware):
    """Middleware для обработки всех необработанных исключений"""
    
    async def dispatch(self, request: Request, call_next):
        start_time = time.time()
        
        try:
            response = await call_next(request)
            
            # Логируем успешные запросы в development режиме
            if hasattr(request.state, 'user_id'):
                process_time = time.time() - start_time
                logger.info(
                    f"Request completed: {request.method} {request.url.path} "
                    f"- {response.status_code} in {process_time:.3f}s"
                )
            
            return response
            
        except Exception as exc:
            # Получаем user_id из request.state если доступен
            user_id = getattr(request.state, 'user_id', None)
            session_id = getattr(request.state, 'session_id', None)
            
            # Дополнительный контекст
            additional_context = {
                'process_time': time.time() - start_time,
                'path': request.url.path,
                'method': request.method
            }
            
            return error_handler.handle_exception(
                error=exc,
                request=request,
                user_id=user_id,
                session_id=session_id,
                additional_context=additional_context
            )


def setup_exception_handlers(app):
    """Настройка глобальных обработчиков исключений для FastAPI"""
    
    @app.exception_handler(AI Interview CopilotException)
    async def ai-interview-copilot_exception_handler(request: Request, exc: AI Interview CopilotException):
        """Обработчик кастомных исключений AI Interview Copilot"""
        user_id = getattr(request.state, 'user_id', None)
        session_id = getattr(request.state, 'session_id', None)
        
        return error_handler.handle_exception(
            error=exc,
            request=request,
            user_id=user_id,
            session_id=session_id
        )
    
    @app.exception_handler(HTTPException)
    async def http_exception_handler(request: Request, exc: HTTPException):
        """Обработчик стандартных HTTP исключений"""
        
        # Преобразуем в AI Interview Copilot исключение для унификации
        if exc.status_code == 401:
            ai-interview-copilot_exc = AI Interview CopilotException(
                message=exc.detail,
                error_code="HTTP_UNAUTHORIZED",
                category=ErrorCategory.AUTHENTICATION,
                severity=ErrorSeverity.MEDIUM,
                status_code=401
            )
        elif exc.status_code == 403:
            ai-interview-copilot_exc = AI Interview CopilotException(
                message=exc.detail,
                error_code="HTTP_FORBIDDEN",
                category=ErrorCategory.AUTHORIZATION,
                severity=ErrorSeverity.MEDIUM,
                status_code=403
            )
        elif exc.status_code == 404:
            ai-interview-copilot_exc = AI Interview CopilotException(
                message=exc.detail,
                error_code="HTTP_NOT_FOUND",
                category=ErrorCategory.NOT_FOUND,
                severity=ErrorSeverity.LOW,
                status_code=404
            )
        else:
            ai-interview-copilot_exc = AI Interview CopilotException(
                message=exc.detail,
                error_code=f"HTTP_{exc.status_code}",
                category=ErrorCategory.SYSTEM,
                severity=ErrorSeverity.MEDIUM,
                status_code=exc.status_code
            )
        
        return error_handler.handle_exception(
            error=ai-interview-copilot_exc,
            request=request,
            user_id=getattr(request.state, 'user_id', None),
            session_id=getattr(request.state, 'session_id', None)
        )
    
    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        """Обработчик ошибок валидации Pydantic"""
        
        # Собираем детали валидационных ошибок
        validation_errors = []
        for error in exc.errors():
            field_path = " -> ".join([str(loc) for loc in error["loc"]])
            validation_errors.append({
                "field": field_path,
                "message": error["msg"],
                "type": error["type"]
            })
        
        # Безопасно обрабатываем body - не включаем FormData в details
        body_info = None
        if hasattr(exc, 'body') and exc.body is not None:
            try:
                # Пытаемся сериализовать body, если это не FormData
                if not hasattr(exc.body, 'fields'):  # FormData имеет атрибут fields
                    body_info = str(exc.body)
            except Exception:
                body_info = "<non-serializable body>"
        
        # Логируем детали валидации для отладки
        logger.warning(f"[VALIDATION_ERROR] Request: {request.method} {request.url.path}")
        logger.warning(f"[VALIDATION_ERROR] Errors: {validation_errors}")
        if body_info:
            logger.warning(f"[VALIDATION_ERROR] Body: {body_info}")
        
        ai-interview-copilot_exc = ValidationError(
            message="Request validation failed",
            error_code="VALIDATION_ERROR",
            details={
                "validation_errors": validation_errors,
                "body": body_info
            }
        )
        
        return error_handler.handle_exception(
            error=ai-interview-copilot_exc,
            request=request,
            user_id=getattr(request.state, 'user_id', None)
        )
    
    @app.exception_handler(StarletteHTTPException)
    async def starlette_http_exception_handler(request: Request, exc: StarletteHTTPException):
        """Обработчик Starlette HTTP исключений"""
        
        ai-interview-copilot_exc = AI Interview CopilotException(
            message=exc.detail,
            error_code=f"STARLETTE_HTTP_{exc.status_code}",
            category=ErrorCategory.SYSTEM,
            severity=ErrorSeverity.MEDIUM,
            status_code=exc.status_code
        )
        
        return error_handler.handle_exception(
            error=ai-interview-copilot_exc,
            request=request,
            user_id=getattr(request.state, 'user_id', None)
        )
    
    @app.exception_handler(Exception)
    async def general_exception_handler(request: Request, exc: Exception):
        """Обработчик всех остальных исключений"""
        
        return error_handler.handle_exception(
            error=exc,
            request=request,
            user_id=getattr(request.state, 'user_id', None),
            session_id=getattr(request.state, 'session_id', None),
            additional_context={
                'exception_type': exc.__class__.__name__
            }
        )
