from sqlalchemy import Column, Integer, String, Boolean, TIMESTAMP, ForeignKey, Text, DateTime, Float, JSON, Index, Enum, Date
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import ARRAY
from datetime import datetime, date
from app.db import Base
import enum



class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True)
    password = Column(String, nullable=True)  # Сделано nullable для OAuth
    name = Column(String)
    experience = Column(String, nullable=True)  # Опыт работы
    profile_tariff = Column(String, default='Pro', server_default='Pro', nullable=False)
    minutes = Column(Integer, default=15, server_default='15', nullable=False)
    avatar_url = Column(String, nullable=True)  # Для изображения из Google
    created_at = Column(TIMESTAMP)  # Дата создания
    updated_at = Column(TIMESTAMP)  # Дата обновления
    logged_out_at = Column(DateTime, nullable=True)  # Время последнего logout для отзыва токенов
    deleted_at = Column(DateTime, nullable=True)  # Время мягкого удаления аккаунта
    delete_reason = Column(String, nullable=True)  # Причина удаления (опционально)
    recovery_expires_at = Column(DateTime, nullable=True)  # Время истечения возможности восстановления
    limits = Column(Boolean, default=True, server_default='true', nullable=False)  # Флаг доступа к авторизации
    low_minutes = Column(Boolean, default=True, server_default='true', nullable=False)  # Флаг минут: true=норма, false=низкий баланс (≤5)
    

    
    # Связи с другими таблицами
    oauth_accounts = relationship("OAuthAccount", back_populates="user")  # Связь с OAuth
    files = relationship("UserFile", back_populates="user")  # Связь с файлами пользователей
    refresh_tokens = relationship("RefreshToken", back_populates="user")  # Связь с refresh токенами
    remember_tokens = relationship("RememberToken", back_populates="user")  # Связь с remember токенами
    resumes = relationship("ResumeProfile", back_populates="user")  # Связь с резюме
    interview_projects = relationship("InterviewProject", back_populates="user")  # Связь с проектами подготовки


class OAuthAccount(Base):
    __tablename__ = "oauth_accounts"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    provider = Column(String(50))  # Например, "google"
    provider_id = Column(String, unique=True)  # Уникальный ID от провайдера
    access_token = Column(String, nullable=True)  # Токен доступа (опционально)
    refresh_token = Column(String, nullable=True)  # Токен обновления (опционально)
    created_at = Column(TIMESTAMP)  # Дата создания
    user = relationship("User", back_populates="oauth_accounts")

class UserFile(Base):
    __tablename__ = "user_files"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    file_type = Column(String(20), default='resume')
    original_filename = Column(String(255))
    stored_filename = Column(String(255))
    file_path = Column(String(500))
    file_size = Column(Integer)
    mime_type = Column(String(100))
    uploaded_at = Column(TIMESTAMP)
    is_active = Column(Boolean, default=True)
    
    # Новые поля для оптимизации обработки резюме
    extracted_text = Column(Text, nullable=True)  # Извлеченный текст из PDF
    extraction_status = Column(String(20), default='pending')  # pending/success/failed
    file_hash = Column(String(64), nullable=True)  # MD5 hash для инвалидации кэша
    
    user = relationship("User", back_populates="files")

class Session(Base):
    __tablename__ = "sessions"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    vacancy = Column(String, nullable=False)  # Информация о вакансии
    position = Column(String, nullable=False)  # Должность
    goal = Column(String, nullable=False)     # Цель интервью
    experience = Column(Text, nullable=True)  # Опыт работы пользователя
    system_prompt = Column(Text, nullable=True)  # Системный промпт для AI
    final_transcription = Column(Text, nullable=True)  # Итоговая транскрипция
    
    # Gemini integration fields
    vacancy_url = Column(String, nullable=True)  # URL вакансии
    gemini_cache_id = Column(String, nullable=True)  # ID кэша в Gemini
    gemini_session_ready = Column(Boolean, default=False)  # Готовность AI-ментора
    gemini_created_at = Column(TIMESTAMP, nullable=True)  # Время создания Gemini сессии
    
    # Session status fields
    is_active = Column(Boolean, default=True)  # Активность сессии
    closed_at = Column(TIMESTAMP, nullable=True)  # Время закрытия сессии
    
    # Notes field
    notes = Column(JSON, nullable=True, default={"notes": []})  # Заметки пользователя
    
    # Project integration field
    project_id = Column(Integer, ForeignKey("interview_projects.id"), nullable=True)  # Связь с проектом подготовки
    
    created_at = Column(TIMESTAMP)  # Дата создания
    updated_at = Column(TIMESTAMP)  # Дата обновления
    
    # Связи
    messages = relationship("SessionMessage", back_populates="session", cascade="all, delete-orphan")
    analysis = relationship("SessionAnalysis", back_populates="session", cascade="all, delete-orphan")
    project = relationship("InterviewProject", back_populates="sessions")

class SessionMessage(Base):
    __tablename__ = "session_messages"
    
    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False)
    message_type = Column(String(20), nullable=False)  # 'user', 'assistant', 'user_text', 'user_image', 'transcription', 'candidate_trans'
    content = Column(Text, nullable=False)  # Текст сообщения или описание изображения
    
    # Поля для работы с файлами/изображениями
    file_path = Column(String(500), nullable=True)  # Путь к файлу (скриншот)
    file_type = Column(String(20), nullable=True)   # Тип файла ('screenshot', 'image')
    file_size = Column(Integer, nullable=True)      # Размер файла в байтах
    mime_type = Column(String(100), nullable=True)  # MIME тип файла
    original_filename = Column(String(255), nullable=True)  # Оригинальное имя файла
    
    # Метаданные для изображений
    image_width = Column(Integer, nullable=True)    # Ширина изображения
    image_height = Column(Integer, nullable=True)   # Высота изображения
    
    # Время ответа AI (только для assistant сообщений)
    response_time_ms = Column(Integer, nullable=True)  # Время ответа от AI в миллисекундах
    
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    
    # Связь с сессией
    session = relationship("Session", back_populates="messages")

class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    token_hash = Column(String(255), unique=True, nullable=False)
    device_info = Column(Text, nullable=True)  # Информация об устройстве
    ip_address = Column(String(45), nullable=True)  # IP адрес (IPv4/IPv6)
    expires_at = Column(TIMESTAMP, nullable=False)  # Дата истечения
    created_at = Column(TIMESTAMP, nullable=False)  # Дата создания
    last_used_at = Column(TIMESTAMP, nullable=True)  # Последнее использование
    is_revoked = Column(Boolean, default=False)  # Отозван ли токен
    user = relationship("User", back_populates="refresh_tokens")

class RememberToken(Base):
    __tablename__ = "remember_tokens"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    token_hash = Column(String(255), unique=True, nullable=False)
    device_fingerprint = Column(Text, nullable=True)  # Fingerprint устройства
    ip_address = Column(String(45), nullable=True)  # IP адрес
    user_agent = Column(Text, nullable=True)  # User Agent браузера
    expires_at = Column(TIMESTAMP, nullable=False)  # Дата истечения
    created_at = Column(TIMESTAMP, nullable=False)  # Дата создания
    last_used_at = Column(TIMESTAMP, nullable=True)  # Последнее использование
    is_revoked = Column(Boolean, default=False)  # Отозван ли токен
    user = relationship("User", back_populates="remember_tokens")

class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    token_hash = Column(String(255), unique=True, nullable=False)  # Хэш токена
    expires_at = Column(TIMESTAMP, nullable=False)  # Время истечения (обычно 1 час)
    created_at = Column(TIMESTAMP, nullable=False)  # Время создания
    is_used = Column(Boolean, default=False)  # Был ли использован токен
    ip_address = Column(String(45), nullable=True)  # IP адрес запроса
    user_agent = Column(Text, nullable=True)  # User Agent браузера
    
    # Связь с пользователем
    user = relationship("User")

class Tariff(Base):
    __tablename__ = "tariffs"
    
    id = Column(Integer, primary_key=True, index=True)
    
    # Основная информация
    name = Column(String(50), unique=True, nullable=False)           # Free, Normal, Extensive, Session, Week
    display_name = Column(String(100), nullable=False)              # Отображаемое название
    
    # Тип тарифа
    tariff_type = Column(String(20), nullable=False)                # 'monthly' или 'one_time'
    
    # Блок цены
    price = Column(Integer, nullable=False)                         # Цена в копейках
    price_display = Column(String(50), nullable=False)             # "Бесплатно", "1 200 руб."
    price_period = Column(String(30), nullable=True)               # "в месяц", "разовая покупка"
    
    # Блок минут
    minutes = Column(Integer, nullable=False)                       # Количество минут
    minutes_display = Column(String(50), nullable=False)           # "15 минут в месяц"
    
    # Описания
    subtitle = Column(Text, nullable=False)                         # "Для знакомства с платформой"
    main_description = Column(Text, nullable=True)                 # Описание под блоком минут
    
    # Возможности
    features = Column(ARRAY(Text), nullable=False)                 # Массив строк с возможностями
    
    # Настройки отображения
    is_popular = Column(Boolean, default=False)                    # Флаг "Популярный"
    button_text = Column(String(50), nullable=False)              # "Начать бесплатно", "Выбрать план"
    
    # Служебные поля
    is_active = Column(Boolean, default=True)                      # Активен ли тариф
    sort_order = Column(Integer, default=0)                        # Порядок отображения
    created_at = Column(TIMESTAMP, default=datetime.utcnow)
    updated_at = Column(TIMESTAMP, default=datetime.utcnow)

class SessionAnalysis(Base):
    __tablename__ = "session_analysis"
    
    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("sessions.id", ondelete="CASCADE"), nullable=False)
    technical_skills_score = Column(Float, nullable=True)  # Оценка технических навыков
    personal_skills_score = Column(Float, nullable=True)   # Оценка личностных навыков
    analysis_details = Column(JSON, nullable=False)        # Полный анализ в JSON (JSONB в PostgreSQL)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    # Связь с сессией
    session = relationship("Session", back_populates="analysis")
    
    # Индекс для быстрого поиска
    __table_args__ = (Index('idx_session_analysis', 'session_id'),)

class EmailDeleteToken(Base):
    __tablename__ = "email_delete_tokens"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    token_hash = Column(String(255), unique=True, nullable=False)  # Хэш токена
    expires_at = Column(TIMESTAMP, nullable=False)  # Время истечения (обычно 7 дней)
    created_at = Column(TIMESTAMP, nullable=False)  # Время создания
    is_used = Column(Boolean, default=False)  # Был ли использован токен
    ip_address = Column(String(45), nullable=True)  # IP адрес запроса
    user_agent = Column(Text, nullable=True)  # User Agent браузера
    
    # Связь с пользователем
    user = relationship("User")


# ===== БЛОГ МОДЕЛИ =====

class BlogCategory(Base):
    __tablename__ = "blog_categories"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)  # Название категории
    slug = Column(String(100), unique=True, nullable=False, index=True)  # ЧПУ для URL
    description = Column(Text, nullable=True)  # Описание категории
    color = Column(String(7), nullable=False, default="#3B82F6")  # HEX цвет для UI
    created_at = Column(TIMESTAMP, default=datetime.utcnow)
    updated_at = Column(TIMESTAMP, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    posts = relationship("BlogPost", back_populates="category")


class BlogAuthor(Base):
    __tablename__ = "blog_authors"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)  # Имя автора
    role = Column(String(100), nullable=True)  # Должность/роль
    avatar = Column(Text, nullable=True)  # Аватар в base64 или URL
    bio = Column(Text, nullable=True)  # Биография автора
    created_at = Column(TIMESTAMP, default=datetime.utcnow)
    updated_at = Column(TIMESTAMP, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    posts = relationship("BlogPost", back_populates="author")


class BlogTag(Base):
    __tablename__ = "blog_tags"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), nullable=False)  # Название тега
    slug = Column(String(50), unique=True, nullable=False, index=True)  # ЧПУ для тега
    created_at = Column(TIMESTAMP, default=datetime.utcnow)
    
    # Связи
    post_tags = relationship("BlogPostTag", back_populates="tag")


class BlogPost(Base):
    __tablename__ = "blog_posts"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)  # Заголовок статьи
    excerpt = Column(Text, nullable=False)  # Краткое описание для карточки
    content = Column(Text, nullable=False)  # Полный контент статьи в markdown
    slug = Column(String(255), unique=True, nullable=False, index=True)  # ЧПУ для URL
    category_id = Column(Integer, ForeignKey("blog_categories.id"), nullable=False)
    author_id = Column(Integer, ForeignKey("blog_authors.id"), nullable=False)
    published_at = Column(DateTime, nullable=False, default=datetime.utcnow)  # Дата публикации
    read_time = Column(Integer, nullable=False, default=5)  # Время чтения в минутах
    cover_image = Column(Text, nullable=True)  # Изображение в base64 или URL
    featured = Column(Boolean, default=False, nullable=False)  # Рекомендуемая статья
    created_at = Column(TIMESTAMP, default=datetime.utcnow)
    updated_at = Column(TIMESTAMP, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    category = relationship("BlogCategory", back_populates="posts")
    author = relationship("BlogAuthor", back_populates="posts")
    post_tags = relationship("BlogPostTag", back_populates="post")
    
    # Индексы для производительности
    __table_args__ = (
        Index('idx_blog_posts_published_featured', 'published_at', 'featured'),
        Index('idx_blog_posts_category_published', 'category_id', 'published_at'),
    )


class BlogPostTag(Base):
    __tablename__ = "blog_post_tags"
    
    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(Integer, ForeignKey("blog_posts.id"), nullable=False)
    tag_id = Column(Integer, ForeignKey("blog_tags.id"), nullable=False)
    
    # Связи
    post = relationship("BlogPost", back_populates="post_tags")
    tag = relationship("BlogTag", back_populates="post_tags")
    
    # Уникальность пары post_id + tag_id
    __table_args__ = (
        Index('idx_blog_post_tags_unique', 'post_id', 'tag_id', unique=True),
    )


# ===== КОНСТРУКТОР РЕЗЮМЕ =====

class ResumeStatus(enum.Enum):
    """Статусы резюме"""
    DRAFT = "DRAFT"
    COMPLETED = "COMPLETED" 
    PUBLISHED = "PUBLISHED"


class EducationType(enum.Enum):
    """Типы образования"""
    HIGHER = "higher"
    ADDITIONAL = "additional"
    CERTIFICATION = "certification"


class EnhancementType(enum.Enum):
    """Типы улучшений текста"""
    OPTIMIZE = "optimize"
    IMPROVE = "improve"
    EXPAND = "expand"


class ResumeProfile(Base):
    """Основная модель резюме"""
    __tablename__ = 'resume_profiles'
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey('users.id'), nullable=False)
    
    # Базовая информация
    title = Column(String(255), nullable=True)  # название резюме
    full_name = Column(String(255), nullable=True)
    email = Column(String(255), nullable=True)
    phone = Column(String(50), nullable=True)
    location = Column(String(255), nullable=True)
    summary = Column(Text, nullable=True)  # секция "О себе"
    
    # Метаданные
    status = Column(Enum(ResumeStatus), default=ResumeStatus.DRAFT, nullable=False)
    source_file_id = Column(Integer, ForeignKey('user_files.id'), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    
    # Связи
    user = relationship("User")
    source_file = relationship("UserFile")
    work_experiences = relationship("WorkExperience", back_populates="resume", cascade="all, delete-orphan")
    educations = relationship("Education", back_populates="resume", cascade="all, delete-orphan")
    skills = relationship("ResumeSkill", back_populates="resume", cascade="all, delete-orphan")
    enhancements = relationship("ResumeTextEnhancement", back_populates="resume", cascade="all, delete-orphan")
    
    # Индексы
    __table_args__ = (
        Index('idx_resume_profiles_user_id', 'user_id'),
        Index('idx_resume_profiles_status', 'status'),
    )


class WorkExperience(Base):
    """Опыт работы"""
    __tablename__ = 'work_experiences'
    
    id = Column(Integer, primary_key=True, index=True)
    resume_id = Column(Integer, ForeignKey('resume_profiles.id'), nullable=False)
    
    # Основная информация
    position = Column(String(255), nullable=False)
    company_name = Column(String(255), nullable=False)
    location = Column(String(255), nullable=True)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=True)  # None = текущая работа
    is_current = Column(Boolean, default=False, nullable=False)
    
    # Описания
    description = Column(Text, nullable=True)  # исходное описание
    enhanced_description = Column(Text, nullable=True)  # AI-улучшенное описание
    
    # Сортировка и метаданные
    order_index = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    
    # Связи
    resume = relationship("ResumeProfile", back_populates="work_experiences")
    
    # Индексы
    __table_args__ = (
        Index('idx_work_experiences_resume_id', 'resume_id'),
    )


class Education(Base):
    """Образование"""
    __tablename__ = 'educations'
    
    id = Column(Integer, primary_key=True, index=True)
    resume_id = Column(Integer, ForeignKey('resume_profiles.id'), nullable=False)
    
    # Основная информация
    institution = Column(String(255), nullable=False)
    degree = Column(String(255), nullable=True)
    field_of_study = Column(String(255), nullable=True)
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True)
    
    # Дополнительная информация
    description = Column(Text, nullable=True)
    education_type = Column(Enum(EducationType), default=EducationType.HIGHER, nullable=False)
    
    # Сортировка и метаданные
    order_index = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    # Связи
    resume = relationship("ResumeProfile", back_populates="educations")
    
    # Индексы
    __table_args__ = (
        Index('idx_educations_resume_id', 'resume_id'),
    )


class ResumeSkill(Base):
    """Навыки резюме"""
    __tablename__ = 'resume_skills'
    
    id = Column(Integer, primary_key=True, index=True)
    resume_id = Column(Integer, ForeignKey('resume_profiles.id'), nullable=False)
    
    skill_name = Column(String(255), nullable=False)
    category = Column(String(100), nullable=True)  # technical, soft, language, etc.
    proficiency_level = Column(Integer, default=3, nullable=False)  # 1-5
    
    # Сортировка
    order_index = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    # Связи
    resume = relationship("ResumeProfile", back_populates="skills")
    
    # Индексы
    __table_args__ = (
        Index('idx_resume_skills_resume_id', 'resume_id'),
    )


class ResumeTextEnhancement(Base):
    """История AI-улучшений текста резюме"""
    __tablename__ = 'resume_text_enhancements'
    
    id = Column(Integer, primary_key=True, index=True)
    resume_id = Column(Integer, ForeignKey('resume_profiles.id'), nullable=False)
    
    # Идентификация секции
    section_type = Column(String(50), nullable=False)  # summary, work_experience, education
    section_id = Column(Integer, nullable=True)  # ID записи в секции (для work_experience, education)
    
    # Содержимое
    original_text = Column(Text, nullable=False)
    enhanced_text = Column(Text, nullable=False)
    enhancement_type = Column(Enum(EnhancementType), nullable=False)
    
    # Применение
    applied = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    # Связи
    resume = relationship("ResumeProfile", back_populates="enhancements")
    
    # Индексы
    __table_args__ = (
        Index('idx_resume_text_enhancements_resume_id', 'resume_id'),
    )


class InterviewStage(Base):
    __tablename__ = "interview_stages"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)  # Системное имя (hr_interview, technical_interview)
    display_name = Column(String(100), nullable=False)  # Отображаемое имя для UI
    description = Column(Text, nullable=True)  # Описание этапа
    order_index = Column(Integer, nullable=False)  # Порядок этапа
    is_active = Column(Boolean, default=True, server_default='true', nullable=False)  # Активность этапа
    created_at = Column(TIMESTAMP, default=datetime.utcnow, nullable=False)
    
    # Связи
    projects = relationship("InterviewProject", back_populates="current_stage")


class InterviewProject(Base):
    __tablename__ = "interview_projects"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(255), nullable=False)  # Название проекта
    vacancy_url = Column(String(500), nullable=True)  # Ссылка на вакансию
    vacancy_description = Column(Text, nullable=True)  # Текст вакансии
    current_stage_id = Column(Integer, ForeignKey("interview_stages.id"), nullable=False)
    status = Column(String(20), default='active', server_default='active', nullable=False)  # active, completed, archived
    
    # JSON поле для вопросов
    questions = Column(JSON, default={
        "interviewer": [],  # Вопросы от интервьюера с ответами
        "candidate": []     # Вопросы которые должен задать кандидат
    }, nullable=False)
    
    # Поля для отслеживания статуса ИИ генерации
    generation_status = Column(String(20), default='pending', server_default='pending', nullable=False)  # pending, in_progress, completed, failed
    generation_started_at = Column(TIMESTAMP, nullable=True)  # Когда началась генерация
    generation_completed_at = Column(TIMESTAMP, nullable=True)  # Когда завершилась генерация
    generation_error = Column(Text, nullable=True)  # Ошибка генерации если была
    generation_retry_count = Column(Integer, default=0, server_default='0', nullable=False)  # Количество попыток
    
    created_at = Column(TIMESTAMP, default=datetime.utcnow, nullable=False)
    updated_at = Column(TIMESTAMP, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    
    # Связи
    user = relationship("User")
    current_stage = relationship("InterviewStage", back_populates="projects")
    sessions = relationship("Session", back_populates="project")
    
    # Индексы
    __table_args__ = (
        Index('idx_interview_projects_user_id', 'user_id'),
        Index('idx_interview_projects_status', 'status'),
        Index('idx_interview_projects_stage_id', 'current_stage_id'),
    )


