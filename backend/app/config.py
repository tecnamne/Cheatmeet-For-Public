"""
Конфигурация приложения с жёсткой типизацией переменных окружения.
Все env переменные валидируются при запуске приложения.
"""
import os
from typing import Optional, List
from dataclasses import dataclass
from enum import Enum


class Environment(str, Enum):
    """Допустимые окружения"""
    DEVELOPMENT = "development"
    PRODUCTION = "production"
    TESTING = "testing"


class ServerZone(str, Enum):
    """Допустимые серверные зоны для Amplitude"""
    US = "US"
    EU = "EU"


@dataclass
class DatabaseConfig:
    """Конфигурация базы данных"""
    url: Optional[str]
    host: Optional[str]
    port: int
    name: Optional[str]
    user: Optional[str]
    password: Optional[str]
    
    def __post_init__(self):
        """Валидация конфигурации БД"""
        if not self.url and not all([self.host, self.name, self.user, self.password]):
            raise ValueError("Необходимо указать либо DATABASE_URL, либо все параметры БД (HOST, NAME, USER, PASSWORD)")


@dataclass
class AuthConfig:
    """Конфигурация аутентификации"""
    secret_key: str
    algorithm: str = "HS256"
    admin_api_key: Optional[str] = None
    
    # OAuth конфигурация
    google_client_id: Optional[str] = None
    google_client_secret: Optional[str] = None
    vk_client_id: Optional[str] = None
    vk_client_secret: Optional[str] = None
    
    # Время жизни токенов (в минутах/днях)
    access_token_expire_minutes: int = 240  # 4 часа
    refresh_token_expire_days: int = 30
    remember_token_expire_days: int = 90
    
    def __post_init__(self):
        """Валидация конфигурации аутентификации"""
        if not self.secret_key:
            raise ValueError("SECRET_KEY обязателен для работы приложения")
        if len(self.secret_key) < 32:
            raise ValueError("SECRET_KEY должен быть не менее 32 символов")


@dataclass
class WebSocketConfig:
    """Конфигурация WebSocket"""
    token_ttl_seconds: int = 120
    algorithm: str = "HS256"
    secret_key: str = "change-me"
    
    def __post_init__(self):
        """Валидация WebSocket конфигурации"""
        if self.secret_key == "change-me":
            raise ValueError("Необходимо указать SECRET_KEY для WebSocket токенов")


@dataclass
class CorsConfig:
    """Конфигурация CORS"""
    origins: List[str]
    methods: List[str] = None
    headers: List[str] = None
    
    def __post_init__(self):
        """Установка значений по умолчанию"""
        if self.methods is None:
            self.methods = ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
        if self.headers is None:
            self.headers = ["Authorization", "Content-Type", "X-Admin-API-Key"]


@dataclass
class EmailConfig:
    """Конфигурация email"""
    smtp_host: str = "smtp.example.com"
    smtp_port: int = 1127
    smtp_username: Optional[str] = None
    smtp_password: Optional[str] = None
    smtp_use_tls: bool = True
    from_email: str = "AI Interview Copilot <no-reply@example.com>"
    support_email: str = "support@example.com"
    app_url: str = "https://interview-copilot.example.com"
    
    def __post_init__(self):
        """Валидация email конфигурации"""
        if self.smtp_username and not self.smtp_password:
            raise ValueError("Если указан SMTP_USERNAME, необходимо указать SMTP_PASSWORD")


@dataclass
class ExternalServicesConfig:
    """Конфигурация внешних сервисов"""
    # Gemini AI
    gemini_api_key: Optional[str] = None
    gemini_timeout: int = 180  # Таймаут для Gemini API в секундах (увеличен для SOCKS proxy)
    
    # Deepgram
    deepgram_api_key: Optional[str] = None
    
    # Amplitude Analytics
    amplitude_api_key: Optional[str] = None
    amplitude_server_zone: ServerZone = ServerZone.US
    amplitude_batch_size: int = 100
    
    # Sentry
    sentry_dsn: Optional[str] = None
    
    # Proxy settings
    https_proxy: Optional[str] = None
    http_proxy: Optional[str] = None


@dataclass
class RedisConfig:
    """Конфигурация Redis"""
    url: Optional[str] = None
    
    def __post_init__(self):
        """Валидация Redis конфигурации"""
        if not self.url:
            raise ValueError("REDIS_URL обязателен для работы WebSocket security")


@dataclass
class CSRFConfig:
    """Конфигурация CSRF защиты"""
    enabled: bool = True
    token_lifetime: int = 14400  # 4 часа для авторизованных пользователей (увеличено для стабильности)
    anonymous_token_lifetime: int = 1800  # 30 минут для анонимных
    rate_limit_per_minute: int = 10  # Лимит генерации токенов
    rate_limit_validation_per_hour: int = 100  # Лимит валидации токенов
    
    def __post_init__(self):
        """Валидация CSRF конфигурации"""
        if self.token_lifetime <= 0:
            raise ValueError("CSRF_TOKEN_LIFETIME должен быть положительным числом")
        if self.anonymous_token_lifetime <= 0:
            raise ValueError("CSRF_ANONYMOUS_TOKEN_LIFETIME должен быть положительным числом")


@dataclass
class AppConfig:
    """Главная конфигурация приложения"""
    environment: Environment
    session_secret_key: Optional[str]
    
    # Подконфигурации
    database: DatabaseConfig
    auth: AuthConfig
    websocket: WebSocketConfig
    cors: CorsConfig
    email: EmailConfig
    external_services: ExternalServicesConfig
    redis: RedisConfig
    csrf: CSRFConfig
    
    def __post_init__(self):
        """Валидация общих настроек"""
        if self.environment == Environment.PRODUCTION:
            if not self.session_secret_key:
                raise ValueError("SESSION_SECRET_KEY обязателен в production")
            if not self.external_services.sentry_dsn:
                print("WARNING: SENTRY_DSN не настроен для production")


def _get_env_bool(key: str, default: str = "false") -> bool:
    """Получение boolean значения из env переменной"""
    return os.getenv(key, default).lower() in ("true", "1", "yes", "on")


def _get_env_int(key: str, default: str) -> int:
    """Получение int значения из env переменной с валидацией"""
    try:
        return int(os.getenv(key, default))
    except ValueError:
        raise ValueError(f"Переменная окружения {key} должна быть числом")


def _get_env_list(key: str, default: str, separator: str = ",") -> List[str]:
    """Получение списка из env переменной"""
    value = os.getenv(key, default)
    return [item.strip() for item in value.split(separator) if item.strip()]


def _get_required_env(key: str) -> str:
    """Получение обязательной env переменной"""
    value = os.getenv(key)
    if not value:
        raise ValueError(f"Обязательная переменная окружения {key} не установлена")
    return value


def load_config() -> AppConfig:
    """Загрузка и валидация конфигурации из переменных окружения"""
    
    # Определение окружения
    env_str = os.getenv("ENVIRONMENT", "development")
    try:
        environment = Environment(env_str)
    except ValueError:
        raise ValueError(f"Неверное значение ENVIRONMENT: {env_str}. Допустимые значения: {[e.value for e in Environment]}")
    
    # Настройка базы данных
    database = DatabaseConfig(
        url=os.getenv("DATABASE_URL"),
        host=os.getenv("DB_HOST"),
        port=_get_env_int("DB_PORT", "5432"),
        name=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD")
    )
    
    # Настройка аутентификации
    auth = AuthConfig(
        secret_key=_get_required_env("SECRET_KEY"),
        algorithm=os.getenv("ALGORITHM", "HS256"),
        admin_api_key=os.getenv("ADMIN_API_KEY"),
        google_client_id=os.getenv("GOOGLE_CLIENT_ID"),
        google_client_secret=os.getenv("GOOGLE_CLIENT_SECRET"),
        vk_client_id=os.getenv("VK_CLIENT_ID"),
        vk_client_secret=os.getenv("VK_CLIENT_SECRET"),
        access_token_expire_minutes=_get_env_int("ACCESS_TOKEN_EXPIRE_MINUTES", "240"),
        refresh_token_expire_days=_get_env_int("REFRESH_TOKEN_EXPIRE_DAYS", "30"),
        remember_token_expire_days=_get_env_int("REMEMBER_TOKEN_EXPIRE_DAYS", "90")
    )
    
    # Настройка WebSocket
    websocket = WebSocketConfig(
        token_ttl_seconds=_get_env_int("WS_TOKEN_TTL_SECONDS", "120"),
        algorithm=os.getenv("ALGORITHM", "HS256"),
        secret_key=os.getenv("SECRET_KEY", "change-me")
    )
    
    # Настройка CORS
    cors = CorsConfig(
        origins=_get_env_list("CORS_ORIGINS", "http://localhost:3000,https://interview-copilot.example.com"),
        methods=_get_env_list("CORS_METHODS", "GET,POST,PUT,DELETE,OPTIONS"),
        headers=_get_env_list("CORS_HEADERS", "Authorization,Content-Type,X-Admin-API-Key")
    )
    
    # Настройка Email
    email = EmailConfig(
        smtp_host=os.getenv("SMTP_HOST", "smtp.example.com"),
        smtp_port=_get_env_int("SMTP_PORT", "1127"),
        smtp_username=os.getenv("SMTP_USERNAME"),
        smtp_password=os.getenv("SMTP_PASSWORD"),
        smtp_use_tls=_get_env_bool("SMTP_USE_TLS", "true"),
        from_email=os.getenv("FROM_EMAIL", "AI Interview Copilot <no-reply@example.com>"),
        support_email=os.getenv("SUPPORT_EMAIL", "support@example.com"),
        app_url=os.getenv("APP_URL", "https://interview-copilot.example.com")
    )
    
    # Настройка внешних сервисов
    amplitude_zone_str = os.getenv("AMPLITUDE_SERVER_ZONE", "US")
    try:
        amplitude_zone = ServerZone(amplitude_zone_str)
    except ValueError:
        raise ValueError(f"Неверное значение AMPLITUDE_SERVER_ZONE: {amplitude_zone_str}")
    
    external_services = ExternalServicesConfig(
        gemini_api_key=os.getenv("GEMINI_API_KEY"),
        gemini_timeout=_get_env_int("GEMINI_TIMEOUT", "180"),
        deepgram_api_key=os.getenv("DEEPGRAM_API_KEY"),
        amplitude_api_key=os.getenv("AMPLITUDE_API_KEY"),
        amplitude_server_zone=amplitude_zone,
        amplitude_batch_size=_get_env_int("AMPLITUDE_BATCH_SIZE", "100"),
        sentry_dsn=os.getenv("SENTRY_DSN"),
        https_proxy=os.getenv("HTTPS_PROXY"),
        http_proxy=os.getenv("HTTP_PROXY")
    )
    
    # Настройка Redis
    redis = RedisConfig(
        url=os.getenv("REDIS_URL")
    )
    
    # Настройка CSRF
    csrf = CSRFConfig(
        enabled=_get_env_bool("CSRF_ENABLED", "true"),
        token_lifetime=_get_env_int("CSRF_TOKEN_LIFETIME", "3600"),
        anonymous_token_lifetime=_get_env_int("CSRF_ANONYMOUS_TOKEN_LIFETIME", "1800"),
        rate_limit_per_minute=_get_env_int("CSRF_RATE_LIMIT_PER_MINUTE", "10"),
        rate_limit_validation_per_hour=_get_env_int("CSRF_RATE_LIMIT_VALIDATION_PER_HOUR", "100")
    )
    
    # Создание главной конфигурации
    config = AppConfig(
        environment=environment,
        session_secret_key=os.getenv("SESSION_SECRET_KEY"),
        database=database,
        auth=auth,
        websocket=websocket,
        cors=cors,
        email=email,
        external_services=external_services,
        redis=redis,
        csrf=csrf
    )
    
    return config


# Глобальная конфигурация приложения
# Загружается при импорте модуля
try:
    app_config = load_config()
except Exception as e:
    print(f"ОШИБКА ЗАГРУЗКИ КОНФИГУРАЦИИ: {e}")
    print("Приложение не может запуститься с некорректной конфигурацией")
    raise


# Удобные алиасы для доступа к конфигурации
def get_database_config() -> DatabaseConfig:
    """Получение конфигурации БД"""
    return app_config.database


def get_auth_config() -> AuthConfig:
    """Получение конфигурации аутентификации"""
    return app_config.auth


def get_websocket_config() -> WebSocketConfig:
    """Получение конфигурации WebSocket"""
    return app_config.websocket


def get_cors_config() -> CorsConfig:
    """Получение конфигурации CORS"""
    return app_config.cors


def get_email_config() -> EmailConfig:
    """Получение конфигурации email"""
    return app_config.email


def get_external_services_config() -> ExternalServicesConfig:
    """Получение конфигурации внешних сервисов"""
    return app_config.external_services


def get_redis_config() -> RedisConfig:
    """Получение конфигурации Redis"""
    return app_config.redis


def get_csrf_config() -> CSRFConfig:
    """Получение конфигурации CSRF"""
    return app_config.csrf


def is_production() -> bool:
    """Проверка production окружения"""
    return app_config.environment == Environment.PRODUCTION


def is_development() -> bool:
    """Проверка development окружения"""
    return app_config.environment == Environment.DEVELOPMENT


def is_testing() -> bool:
    """Проверка testing окружения"""
    return app_config.environment == Environment.TESTING
