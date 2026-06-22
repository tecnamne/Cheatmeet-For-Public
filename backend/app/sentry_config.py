"""
Конфигурация и инициализация Sentry для мониторинга ошибок
"""
import sentry_sdk
from sentry_sdk.integrations.fastapi import FastApiIntegration
from sentry_sdk.integrations.sqlalchemy import SqlalchemyIntegration
from sentry_sdk.integrations.logging import LoggingIntegration
from dotenv import load_dotenv
from app.config import get_external_services_config, app_config, ExternalServicesConfig

# Загружаем переменные окружения
load_dotenv()

def init_sentry():
    """
    Инициализация Sentry для отслеживания ошибок
    """
    external_config: ExternalServicesConfig = get_external_services_config()
    sentry_dsn = external_config.sentry_dsn
    environment = app_config.environment.value
    
    if not sentry_dsn:
        print("⚠️  SENTRY_DSN не найден в переменных окружения. Sentry не будет инициализирован.")
        return
    
    # Настройка интеграций
    integrations = [
        # FastAPI интеграция - отслеживает HTTP запросы и ошибки
        FastApiIntegration(),
        
        # SQLAlchemy интеграция - отслеживает DB ошибки
        SqlalchemyIntegration(),
        
        # Логирование интеграция - отправляет важные логи в Sentry
        LoggingIntegration(
            level="INFO",        # Минимальный уровень логов
            event_level="ERROR"  # Только ERROR+ становятся событиями в Sentry
        ),
    ]
    
    # Инициализация Sentry
    sentry_sdk.init(
        dsn=sentry_dsn,
        environment=environment,
        integrations=integrations,
        
        # Процент транзакций для performance мониторинга
        traces_sample_rate=0.1 if environment == "production" else 1.0,
        
        # Дополнительные настройки
        attach_stacktrace=True,      # Прикреплять стек вызовов
        send_default_pii=False,      # НЕ отправлять персональные данные
        max_breadcrumbs=50,          # Максимум breadcrumbs для контекста
        
        # Фильтрация чувствительных данных
        before_send=filter_sensitive_data,
    )
    
    print(f"✅ Sentry инициализирован для окружения: {environment}")

def filter_sensitive_data(event, hint):
    """
    Фильтрует чувствительные данные перед отправкой в Sentry
    """
    
    # Удаляем токены и пароли из параметров запроса
    if 'request' in event and 'query_string' in event['request']:
        query_string = event['request']['query_string']
        if 'token=' in query_string:
            event['request']['query_string'] = '[FILTERED]'
    
    # Удаляем чувствительные данные из заголовков
    if 'request' in event and 'headers' in event['request']:
        headers = event['request']['headers']
        sensitive_headers = ['authorization', 'cookie', 'x-api-key']
        for header in sensitive_headers:
            if header in headers:
                headers[header] = '[FILTERED]'
    
    # Удаляем чувствительные данные из POST данных
    if 'request' in event and 'data' in event['request']:
        data = event['request']['data']
        if isinstance(data, dict):
            sensitive_fields = ['password', 'token', 'secret', 'key']
            for field in sensitive_fields:
                if field in data:
                    data[field] = '[FILTERED]'
    
    return event

def capture_interview_error(error_type: str, session_id: int = None, user_id: int = None, **extra_data):
    """
    Специальная функция для отслеживания ошибок во время собеседований
    """
    with sentry_sdk.configure_scope() as scope:
        # Добавляем контекст специфичный для собеседований
        scope.set_tag("error_category", "interview")
        scope.set_tag("error_type", error_type)
        
        if session_id:
            scope.set_context("interview_session", {
                "session_id": session_id,
                "user_id": user_id,
                **extra_data
            })
        
        # Захватываем ошибку
        sentry_sdk.capture_message(
            f"Interview Error: {error_type}",
            level="error"
        )

def capture_websocket_error(ws_type: str, session_id: int = None, error_details: dict = None):
    """
    Специальная функция для отслеживания WebSocket ошибок
    """
    with sentry_sdk.configure_scope() as scope:
        scope.set_tag("error_category", "websocket")
        scope.set_tag("websocket_type", ws_type)
        
        scope.set_context("websocket_context", {
            "session_id": session_id,
            "websocket_type": ws_type,
            **(error_details or {})
        })
        
        sentry_sdk.capture_message(
            f"WebSocket Error: {ws_type}",
            level="error"
        )

def capture_ai_error(error_type: str, model: str = None, cost_usd: float = None, **extra_data):
    """
    Специальная функция для отслеживания ошибок AI/Gemini
    """
    with sentry_sdk.configure_scope() as scope:
        scope.set_tag("error_category", "ai")
        scope.set_tag("ai_model", model or "unknown")
        
        scope.set_context("ai_context", {
            "error_type": error_type,
            "model": model,
            "cost_usd": cost_usd,
            **extra_data
        })
        
        sentry_sdk.capture_message(
            f"AI Error: {error_type}",
            level="error"
        )

def capture_blog_error(exception: Exception, context: dict = None):
    """
    Специальная функция для отслеживания ошибок блога
    """
    with sentry_sdk.configure_scope() as scope:
        scope.set_tag("error_category", "blog")
        scope.set_tag("component", "blog_api")
        
        if context:
            scope.set_context("blog_context", context)
        
        sentry_sdk.capture_exception(exception)

def capture_registration_error(exception: Exception, context: dict = None):
    """
    Специальная функция для отслеживания ошибок лимитов регистрации
    """
    with sentry_sdk.configure_scope() as scope:
        scope.set_tag("error_category", "registration")
        scope.set_tag("component", "registration_limits")
        
        if context:
            scope.set_context("registration_context", context)
        
        sentry_sdk.capture_exception(exception)
