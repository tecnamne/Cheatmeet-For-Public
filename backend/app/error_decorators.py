"""
Декораторы и утилиты для упрощения обработки ошибок в эндпойнтах
"""
import functools
import inspect
from typing import Callable, Any, Optional, Dict, Type, Union
from fastapi import Request, Depends
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError, IntegrityError, NoResultFound

from app.error_handler import (
    AI Interview CopilotException,
    DatabaseError,
    NotFoundError,
    ExternalServiceError,
    AIServiceError,
    ValidationError,
    BusinessLogicError,
    error_handler,
    create_success_response
)
from app.db import get_db


def handle_errors(
    error_mappings: Optional[Dict[Type[Exception], Type[AI Interview CopilotException]]] = None,
    default_message: str = "Operation failed",
    auto_success_response: bool = True
):
    """
    Декоратор для автоматической обработки ошибок в эндпойнтах.
    
    Args:
        error_mappings: Словарь маппинга исключений на кастомные AI Interview Copilot исключения
        default_message: Сообщение по умолчанию для неожиданных ошибок
        auto_success_response: Автоматически оборачивать результат в SuccessResponse
    """
    
    if error_mappings is None:
        # Стандартные маппинги для частых ошибок
        error_mappings = {
            # SQLAlchemy ошибки
            IntegrityError: lambda e: DatabaseError(
                message="Database integrity constraint violation",
                operation="database_operation",
                details={"original_error": str(e.orig) if hasattr(e, 'orig') else str(e)}
            ),
            NoResultFound: lambda e: NotFoundError(
                resource="Resource",
                details={"query_error": str(e)}
            ),
            SQLAlchemyError: lambda e: DatabaseError(
                message="Database operation failed",
                operation="database_operation",
                details={"original_error": str(e)}
            ),
            
            # Стандартные Python ошибки  
            ValueError: lambda e: ValidationError(str(e)),
            KeyError: lambda e: ValidationError(f"Missing required key: {str(e)}"),
            FileNotFoundError: lambda e: NotFoundError("File", details={"path": str(e)}),
        }
    
    def decorator(func: Callable) -> Callable:
        @functools.wraps(func)
        async def async_wrapper(*args, **kwargs):
            try:
                result = await func(*args, **kwargs)
                
                # Автоматически оборачиваем в SuccessResponse если нужно
                if auto_success_response and not isinstance(result, dict) or not result.get('success'):
                    return create_success_response(data=result)
                
                return result
                
            except AI Interview CopilotException:
                # Наши кастомные исключения пропускаем дальше
                raise
            except Exception as e:
                # Пытаемся сопоставить с маппингами
                for exception_type, error_factory in error_mappings.items():
                    if isinstance(e, exception_type):
                        if callable(error_factory):
                            raise error_factory(e)
                        else:
                            raise error_factory
                
                # Если не нашли маппинг, создаём общую AI Interview Copilot ошибку
                raise AI Interview CopilotException(
                    message=default_message,
                    details={"original_error": str(e), "error_type": e.__class__.__name__}
                )
        
        @functools.wraps(func)
        def sync_wrapper(*args, **kwargs):
            try:
                result = func(*args, **kwargs)
                
                # Автоматически оборачиваем в SuccessResponse если нужно
                if auto_success_response and not isinstance(result, dict) or not result.get('success'):
                    return create_success_response(data=result)
                
                return result
                
            except AI Interview CopilotException:
                # Наши кастомные исключения пропускаем дальше
                raise
            except Exception as e:
                # Пытаемся сопоставить с маппингами
                for exception_type, error_factory in error_mappings.items():
                    if isinstance(e, exception_type):
                        if callable(error_factory):
                            raise error_factory(e)
                        else:
                            raise error_factory
                
                # Если не нашли маппинг, создаём общую AI Interview Copilot ошибку
                raise AI Interview CopilotException(
                    message=default_message,
                    details={"original_error": str(e), "error_type": e.__class__.__name__}
                )
        
        # Возвращаем соответствующий wrapper в зависимости от типа функции
        if inspect.iscoroutinefunction(func):
            return async_wrapper
        else:
            return sync_wrapper
    
    return decorator


def database_operation(operation_name: str):
    """Декоратор для операций с базой данных"""
    return handle_errors(
        error_mappings={
            IntegrityError: lambda e: DatabaseError(
                message=f"Database integrity error in {operation_name}",
                operation=operation_name,
                details={"constraint_error": str(e.orig) if hasattr(e, 'orig') else str(e)}
            ),
            NoResultFound: lambda e: NotFoundError(
                resource="Database record",
                details={"operation": operation_name}
            ),
            SQLAlchemyError: lambda e: DatabaseError(
                message=f"Database error in {operation_name}",
                operation=operation_name,
                details={"original_error": str(e)}
            )
        },
        default_message=f"Database operation '{operation_name}' failed"
    )


def external_service_operation(service_name: str):
    """Декоратор для операций с внешними сервисами"""
    return handle_errors(
        error_mappings={
            ConnectionError: lambda e: ExternalServiceError(
                service=service_name,
                message="Connection failed",
                details={"connection_error": str(e)}
            ),
            TimeoutError: lambda e: ExternalServiceError(
                service=service_name,
                message="Request timeout",
                details={"timeout_error": str(e)}
            ),
            ValueError: lambda e: ExternalServiceError(
                service=service_name,
                message="Invalid response format", 
                details={"validation_error": str(e)}
            )
        },
        default_message=f"External service '{service_name}' operation failed"
    )


def ai_service_operation(service_name: str, model_name: Optional[str] = None):
    """Декоратор для операций с AI сервисами"""
    return handle_errors(
        error_mappings={
            ConnectionError: lambda e: AIServiceError(
                service=service_name,
                message="AI service connection failed",
                model=model_name,
                details={"connection_error": str(e)}
            ),
            TimeoutError: lambda e: AIServiceError(
                service=service_name,
                message="AI service timeout",
                model=model_name,
                details={"timeout_error": str(e)}
            ),
            ValueError: lambda e: AIServiceError(
                service=service_name,
                message="Invalid AI response format",
                model=model_name,
                details={"validation_error": str(e)}
            )
        },
        default_message=f"AI service '{service_name}' operation failed"
    )


def file_operation(operation_type: str = "file_processing"):
    """Декоратор для операций с файлами"""
    return handle_errors(
        error_mappings={
            FileNotFoundError: lambda e: NotFoundError(
                resource="File",
                details={"file_path": str(e), "operation": operation_type}
            ),
            PermissionError: lambda e: AI Interview CopilotException(
                message=f"Permission denied for {operation_type}",
                error_code="FILE_PERMISSION_DENIED",
                status_code=403,
                details={"permission_error": str(e), "operation": operation_type}
            ),
            OSError: lambda e: AI Interview CopilotException(
                message=f"File system error during {operation_type}",
                error_code="FILE_SYSTEM_ERROR",
                status_code=500,
                details={"os_error": str(e), "operation": operation_type}
            )
        },
        default_message=f"File operation '{operation_type}' failed"
    )


# Утилитарные функции для частых проверок

def ensure_user_exists(db: Session, user_id: int):
    """Проверяет существование пользователя, выбрасывает NotFoundError если не найден"""
    from app.models import User
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise NotFoundError("User", user_id)
    return user


def ensure_session_exists(db: Session, session_id: int, user_id: Optional[int] = None):
    """Проверяет существование сессии, опционально проверяет владельца"""
    from app.models import Session as SessionModel
    
    query = db.query(SessionModel).filter(SessionModel.id == session_id)
    if user_id:
        query = query.filter(SessionModel.user_guid == user_id)
    
    session = query.first()
    if not session:
        if user_id:
            raise NotFoundError("Session", session_id, details={"reason": "not_found_or_no_access"})
        else:
            raise NotFoundError("Session", session_id)
    return session


def ensure_resume_exists(db: Session, resume_id: int, user_id: Optional[int] = None):
    """Проверяет существование резюме, опционально проверяет владельца"""
    from app.models import ResumeProfile
    
    query = db.query(ResumeProfile).filter(ResumeProfile.id == resume_id)
    if user_id:
        query = query.filter(ResumeProfile.user_guid == user_id)
    
    resume = query.first()
    if not resume:
        if user_id:
            raise NotFoundError("Resume", resume_id, details={"reason": "not_found_or_no_access"})
        else:
            raise NotFoundError("Resume", resume_id)
    return resume


def validate_required_fields(data: dict, required_fields: list, field_context: str = "request"):
    """Валидация обязательных полей в данных"""
    missing_fields = []
    
    for field in required_fields:
        if field not in data or data[field] is None or data[field] == "":
            missing_fields.append(field)
    
    if missing_fields:
        raise ValidationError(
            message=f"Missing required fields in {field_context}",
            details={
                "missing_fields": missing_fields,
                "required_fields": required_fields
            }
        )


def validate_business_rule(condition: bool, message: str, error_code: str = None, **kwargs):
    """Валидация бизнес-правила"""
    if not condition:
        raise BusinessLogicError(
            message=message,
            error_code=error_code,
            **kwargs
        )
