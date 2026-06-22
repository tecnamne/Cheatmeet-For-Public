# Паттерны разработки AI Interview Copilot Backend

Данный документ описывает архитектурные паттерны и подходы, используемые в проекте AI Interview Copilot Backend. Используйте эти примеры для создания нового функционала в едином стиле.

## Содержание
1. [Архитектура проекта](#архитектура-проекта)
2. [Структура API эндпоинтов](#структура-api-эндпоинтов)
3. [Модели данных (SQLAlchemy)](#модели-данных-sqlalchemy)
4. [Схемы валидации (Pydantic)](#схемы-валидации-pydantic)
5. [Аутентификация и авторизация](#аутентификация-и-авторизация)
6. [База данных и миграции](#база-данных-и-миграции)
7. [Обработка ошибок](#обработка-ошибок)
8. [Логирование и мониторинг](#логирование-и-мониторинг)
9. [Файловая структура](#файловая-структура)

---

## Архитектура проекта

### Общие принципы
- **FastAPI** как основной веб-фреймворк
- **SQLAlchemy** для работы с базой данных
- **Pydantic** для валидации данных
- **PostgreSQL** как основная база данных
- **Alembic** для миграций
- **JWT** для аутентификации
- **Модульная архитектура** - каждый функциональный блок в отдельном файле

### Структура файлов
```
app/
├── main.py              # Основной файл приложения, регистрация роутов
├── auth.py              # Аутентификация и авторизация
├── models.py            # SQLAlchemy модели
├── schemas.py           # Pydantic схемы
├── db.py                # Конфигурация базы данных
├── sessions.py          # Функционал сессий интервью
├── profile.py           # Управление профилем пользователя
├── files.py             # Работа с файлами
├── blog.py              # Блог функционал
├── resume.py            # Конструктор резюме
└── ...
```

---

## Структура API эндпоинтов

### 1. Базовый паттерн эндпоинта

```python
from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session
from app.db import get_db
from app.auth import get_current_user_hybrid
from app.models import User, SomeModel
from app.schemas import SomeRequest, SomeResponse

async def some_endpoint(
    request: SomeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
) -> SomeResponse:
    """
    Описание эндпоинта
    
    POST /api/backend/some/endpoint
    """
    try:
        # Валидация входных данных
        if not request.required_field:
            raise HTTPException(
                status_code=400,
                detail="Required field is missing"
            )
        
        # Бизнес-логика
        result = process_something(request, current_user, db)
        
        # Возвращаем ответ
        return SomeResponse(
            success=True,
            data=result,
            message="Operation completed successfully"
        )
        
    except HTTPException:
        # Перебрасываем HTTP исключения как есть
        raise
    except Exception as e:
        logger.error(f"Error in some_endpoint: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Internal server error: {str(e)}"
        )
```

### 2. Регистрация в main.py

```python
# В app/main.py
from app.some_module import some_endpoint

# Регистрация эндпоинта
app.post("/api/backend/some/endpoint", response_model=SomeResponse)(some_endpoint)
```

### 3. CRUD паттерны

#### Создание записи
```python
async def create_item(
    request: CreateItemRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
):
    try:
        # Создаем новую запись
        new_item = ItemModel(
            user_id=current_user.id,
            name=request.name,
            description=request.description,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        
        db.add(new_item)
        db.flush()  # Получаем ID без коммита
        
        item_id = new_item.id
        logger.info(f"Created item with ID: {item_id}")
        
        # Дополнительная логика, если нужна
        
        db.commit()
        db.refresh(new_item)
        
        return CreateItemResponse(
            success=True,
            item_id=item_id,
            message="Item created successfully"
        )
        
    except Exception as e:
        db.rollback()
        logger.error(f"Error creating item: {e}")
        raise HTTPException(status_code=500, detail=str(e))
```

#### Обновление записи
```python
async def update_item(
    item_id: int,
    request: UpdateItemRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
):
    try:
        # Получаем запись
        item = db.query(ItemModel).filter(ItemModel.id == item_id).first()
        if not item:
            raise HTTPException(status_code=404, detail="Item not found")
        
        # Проверяем доступ
        if item.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        # Обновляем поля
        if request.name is not None:
            item.name = request.name
        if request.description is not None:
            item.description = request.description
        
        item.updated_at = datetime.utcnow()
        
        db.commit()
        db.refresh(item)
        
        return UpdateItemResponse(success=True, message="Item updated")
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error updating item {item_id}: {e}")
        raise HTTPException(status_code=500, detail=str(e))
```

#### Удаление записи
```python
async def delete_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
):
    try:
        item = db.query(ItemModel).filter(ItemModel.id == item_id).first()
        if not item:
            raise HTTPException(status_code=404, detail="Item not found")
        
        if item.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        db.delete(item)
        db.commit()
        
        return DeleteResponse(success=True, message="Item deleted")
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error deleting item {item_id}: {e}")
        raise HTTPException(status_code=500, detail=str(e))
```

---

## Модели данных (SQLAlchemy)

### 1. Базовая структура модели

```python
from sqlalchemy import Column, Integer, String, Boolean, TIMESTAMP, ForeignKey, Text, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.db import Base

class ItemModel(Base):
    __tablename__ = "items"
    
    # Основные поля
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    
    # Статусы и флаги
    is_active = Column(Boolean, default=True, nullable=False)
    status = Column(String(50), default="draft", nullable=False)
    
    # Временные метки
    created_at = Column(TIMESTAMP, default=datetime.utcnow, nullable=False)
    updated_at = Column(TIMESTAMP, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    deleted_at = Column(DateTime, nullable=True)  # Для мягкого удаления
    
    # Связи
    user = relationship("User", back_populates="items")
    sub_items = relationship("SubItemModel", back_populates="item", cascade="all, delete-orphan")
```

### 2. Паттерны связей

#### One-to-Many
```python
# В родительской модели
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    # ... другие поля
    
    # Связь
    sessions = relationship("Session", back_populates="user")

# В дочерней модели
class Session(Base):
    __tablename__ = "sessions"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    # ... другие поля
    
    # Связь
    user = relationship("User", back_populates="sessions")
```

#### Many-to-Many через промежуточную таблицу
```python
class BlogPostTag(Base):
    __tablename__ = "blog_post_tags"
    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(Integer, ForeignKey("blog_posts.id"), nullable=False)
    tag_id = Column(Integer, ForeignKey("blog_tags.id"), nullable=False)
    
class BlogPost(Base):
    __tablename__ = "blog_posts"
    # ... поля
    tags = relationship("BlogTag", secondary="blog_post_tags", back_populates="posts")
```

### 3. Индексы и ограничения

```python
from sqlalchemy import Index

class SessionMessage(Base):
    __tablename__ = "session_messages"
    # ... поля
    
    # Составной индекс
    __table_args__ = (
        Index('idx_session_messages_session_created', 'session_id', 'created_at'),
        Index('idx_session_messages_type', 'message_type'),
    )
```

---

## Схемы валидации (Pydantic)

### 1. Базовые паттерны схем

```python
from pydantic import BaseModel, Field, validator
from typing import Optional, List
from datetime import datetime

# Базовая схема
class ItemBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    is_active: bool = True

# Схема для создания
class ItemCreate(ItemBase):
    pass

# Схема для обновления (все поля опциональные)
class ItemUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    is_active: Optional[bool] = None

# Схема ответа
class ItemResponse(ItemBase):
    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True  # Для работы с SQLAlchemy моделями

# Схема для списка
class ItemListResponse(BaseModel):
    items: List[ItemResponse]
    total: int
    page: int
    per_page: int
```

### 2. Валидаторы

```python
class UserRegisterRequest(BaseModel):
    email: str
    password: str
    name: str
    
    @validator('email')
    def validate_email(cls, v):
        if '@' not in v:
            raise ValueError('Invalid email format')
        return v.lower()
    
    @validator('password')
    def validate_password(cls, v):
        if len(v) < 8:
            raise ValueError('Password must be at least 8 characters')
        return v
```

### 3. Схемы ответов

```python
# Базовый ответ
class BaseResponse(BaseModel):
    success: bool
    message: str

# Ответ с данными
class DataResponse(BaseResponse):
    data: Optional[dict] = None

# Ответ для операций
class OperationResponse(BaseResponse):
    operation_id: Optional[str] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)
```

---

## Аутентификация и авторизация

### 1. JWT токены

```python
from jose import jwt, JWTError
from datetime import datetime, timedelta

def create_access_token(data: dict, expires_delta: timedelta):
    to_encode = data.copy()
    expire = datetime.utcnow() + expires_delta
    to_encode.update({"exp": expire, "iat": datetime.utcnow()})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt
```

### 2. Зависимости для аутентификации

```python
# Обязательная аутентификация
async def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: int = int(payload.get("sub"))
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise credentials_exception
    
    return user

# Гибридная аутентификация (Bearer или Cookie)
async def get_current_user_hybrid(request: Request, db: Session = Depends(get_db)):
    # Сначала проверяем Bearer токен
    auth_header = request.headers.get("authorization")
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1]
        # ... проверка Bearer токена
        
    # Fallback на cookie
    auth_token = request.cookies.get("authToken")
    if auth_token:
        # ... проверка cookie токена
    
    raise HTTPException(status_code=401, detail="Authentication required")
```

### 3. Проверка доступа

```python
def check_user_authorization_restrictions(user: User) -> dict:
    """Проверяет ограничения пользователя"""
    if user.deleted_at is not None:
        return {
            "allowed": False,
            "message": "Account was deleted",
            "action": "recovery_offer"
        }
    
    return {"allowed": True}
```

---

## База данных и миграции

### 1. Создание миграций

```bash
# Создание новой миграции
alembic revision --autogenerate -m "add_new_table"

# Применение миграций
alembic upgrade head

# Откат миграции
alembic downgrade -1
```

### 2. Структура миграции

```python
def upgrade() -> None:
    """Upgrade schema."""
    # Создание таблицы
    op.create_table('new_table',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('created_at', sa.TIMESTAMP(), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Создание индекса
    op.create_index('idx_new_table_name', 'new_table', ['name'])

def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('idx_new_table_name', table_name='new_table')
    op.drop_table('new_table')
```

### 3. Работа с сессиями БД

```python
# Транзакции с rollback
try:
    # Операции с БД
    db.add(new_object)
    db.flush()  # Получаем ID без коммита
    
    # Дополнительные операции
    
    db.commit()  # Финальный коммит
except Exception as e:
    db.rollback()
    logger.error(f"Database error: {e}")
    raise
```

---

## Обработка ошибок

### 1. Стандартные паттерны

```python
async def some_function():
    try:
        # Основная логика
        
    except HTTPException:
        # Перебрасываем HTTP исключения как есть
        raise
    except ValidationError as e:
        # Ошибки валидации
        logger.error(f"Validation error: {e}")
        raise HTTPException(status_code=400, detail="Validation failed")
    except Exception as e:
        # Общие ошибки
        logger.error(f"Unexpected error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Internal server error")
```

### 2. Кастомные исключения

```python
class ItemNotFoundError(HTTPException):
    def __init__(self, item_id: int):
        super().__init__(
            status_code=404,
            detail=f"Item with ID {item_id} not found"
        )

class AccessDeniedError(HTTPException):
    def __init__(self, resource: str):
        super().__init__(
            status_code=403,
            detail=f"Access denied to {resource}"
        )
```

---

## Логирование и мониторинг

### 1. Настройка логирования

```python
import logging
from app.logging_config import logger

# В начале модуля
logger = logging.getLogger(__name__)

# Использование
logger.info(f"Processing request for user {user_id}")
logger.warning(f"Validation warning: {message}")
logger.error(f"Error processing request: {error}")
```

### 2. Интеграция с Sentry

```python
from app.sentry_config import capture_interview_error

try:
    # Операция
except Exception as e:
    logger.error(f"Operation failed: {e}")
    
    # Отправка в Sentry
    capture_interview_error(
        error_type="operation_failed",
        user_id=user.id,
        session_id=session_id,
        error_message=str(e),
        additional_context={"request_data": request.dict()}
    )
    raise
```

### 3. Amplitude аналитика

```python
from app.amplitude_service import AmplitudeService
from app.amplitude_schemas import UserActionEvent

amplitude_service = AmplitudeService()

try:
    # Трекинг события
    event = UserActionEvent(
        user_id=str(user.id),
        action_type="item_created",
        item_id=item.id
    )
    await amplitude_service.track_event_schema(event)
except Exception as e:
    logger.error(f"Failed to track event: {e}")
```

---

## Файловая структура

### 1. Организация по функциям

```
app/
├── auth.py              # Все функции аутентификации
├── sessions.py          # Управление сессиями
├── profile.py           # Профиль пользователя
├── files.py             # Работа с файлами
├── blog.py              # Блог
└── resume.py            # Конструктор резюме
```

### 2. Паттерн модуля

```python
# В начале файла - импорты
from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session
from app.db import get_db
from app.auth import get_current_user_hybrid
# ... другие импорты

# Инициализация сервисов
service = SomeService()
logger = logging.getLogger(__name__)

# Вспомогательные функции
def helper_function():
    pass

# Основные функции эндпоинтов
async def main_endpoint():
    pass

# Регистрация в main.py через import
```

### 3. Константы и конфигурация

```python
# Константы в начале файла или отдельном файле
DEFAULT_PAGE_SIZE = 20
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB
ALLOWED_FILE_TYPES = ["image/jpeg", "image/png", "application/pdf"]

# Конфигурация из переменных окружения
SECRET_KEY = os.getenv("SECRET_KEY")
DATABASE_URL = os.getenv("DATABASE_URL")
```

---

## Примеры использования паттернов

### 1. Создание нового API модуля

1. Создайте файл `app/new_feature.py`
2. Добавьте модели в `app/models.py`
3. Добавьте схемы в `app/schemas.py`
4. Создайте миграцию: `alembic revision --autogenerate -m "add_new_feature"`
5. Зарегистрируйте эндпоинты в `app/main.py`

### 2. Добавление нового эндпоинта

```python
# app/new_feature.py
async def create_item(
    request: CreateItemRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
) -> CreateItemResponse:
    # Следуйте паттернам из примеров выше

# app/main.py
from app.new_feature import create_item
app.post("/api/backend/items", response_model=CreateItemResponse)(create_item)
```

---

## Заключение

Эти паттерны обеспечивают:
- **Консистентность** в структуре кода
- **Надежность** через единообразную обработку ошибок
- **Масштабируемость** через модульную архитектуру
- **Поддерживаемость** через четкие соглашения

При разработке нового функционала всегда ориентируйтесь на эти паттерны и примеры из существующего кода.
