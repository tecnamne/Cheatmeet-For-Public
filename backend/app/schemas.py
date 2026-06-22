from pydantic import BaseModel, Field, EmailStr, validator
from typing import List, Dict, Any, Optional, Literal
from datetime import datetime, date
from enum import Enum

# Схемы для заметок
class SessionNote(BaseModel):
    id: int
    text: str
    created_at: Optional[datetime] = None

class SessionNotesContainer(BaseModel):
    notes: List[SessionNote] = []

class UserRegisterRequest(BaseModel):
    email: str
    password: str
    name: str

class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str

class LinkEmailRequest(BaseModel):
    new_email: str
    password: str

class UpdateProfileRequest(BaseModel):
    name: Optional[str] = None
    experience: Optional[str] = None

class SessionInitRequest(BaseModel):
    user_id: int
    vacancy: str  # URL вакансии для анализа
    position: str
    goal: str
    notes: Optional[SessionNotesContainer] = None

class SessionInitResponse(BaseModel):
    success: bool
    message: str
    session_id: Optional[int] = None
    gemini_session_ready: Optional[bool] = False  # Статус готовности AI-ментора
    low_minutes_warning: Optional[dict] = None  # Предупреждение о низком балансе
    vacancy_warning: Optional[dict] = None  # Предупреждение о вакансии
    # Новые поля для проектов
    has_active_projects: Optional[bool] = False
    active_projects: Optional[List["InterviewProjectListItem"]] = []
    show_project_selection_modal: Optional[bool] = False

class SessionNotesResponse(BaseModel):
    """Response model for session notes in markdown format"""
    markdown_content: str = Field(..., description="Notes formatted as markdown text")

class SessionProjectLinkRequest(BaseModel):
    """Request model for linking session to interview project"""
    session_id: int
    project_id: int

class SessionProjectLinkResponse(BaseModel):
    """Response model for session-project linking"""
    success: bool
    message: str
    session_id: int
    project_id: int

class GeminiInitRequest(BaseModel):
    session_id: int

class GeminiInitResponse(BaseModel):
    success: bool
    message: str
    gemini_session_ready: bool
    cache_id: Optional[str] = None
    error: Optional[str] = None
    low_minutes_warning: Optional[dict] = None  # Предупреждение о низком балансе

class TokenResponse(BaseModel):
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    token_type: Optional[str] = "bearer"
    expires_in: Optional[int] = None  # Время жизни access token в секундах
    user: Optional[dict] = None
    message: Optional[str] = None  # Сообщение для пользователя (например, при limits=false)
    action: Optional[str] = None   # Действие (например, "queue_notification" или "recovery_offer")

class LoginWithRememberResponse(TokenResponse):
    remember_token: Optional[str] = None  # Remember me токен

class RefreshTokenRequest(BaseModel):
    refresh_token: str

class LoginRequest(BaseModel):
    email: str
    password: str
    remember_me: Optional[bool] = False

class ForgotPasswordRequest(BaseModel):
    email: str

class ForgotPasswordResponse(BaseModel):
    success: bool
    message: str

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

class ResetPasswordResponse(BaseModel):
    success: bool
    message: str

class DeleteAccountRequest(BaseModel):
    password: str
    reason: Optional[str] = None  # Причина удаления (опционально)

class DeleteAccountResponse(BaseModel):
    success: bool
    message: str
    recovery_expires_at: datetime

class RecoverAccountRequest(BaseModel):
    email: str
    password: str

class RecoverAccountResponse(BaseModel):
    success: bool
    message: str

# OAuth схемы для NextAuth.js интеграции
class OAuthCallbackRequest(BaseModel):
    provider: str  # 'google', 'vk', etc.
    email: str
    name: Optional[str] = None
    google_id: Optional[str] = None  # Google provider ID
    vk_id: Optional[str] = None      # VK provider ID

class OAuthCallbackResponse(BaseModel):
    success: bool
    access_token: str
    refresh_token: str
    user_id: int
    message: str

# Схема для проверки токенов NextAuth.js
class VerifyTokenRequest(BaseModel):
    token: str

class VerifyTokenResponse(BaseModel):
    valid: bool
    user_id: Optional[int] = None
    email: Optional[str] = None
    name: Optional[str] = None
    message: str

class TariffResponse(BaseModel):
    id: int
    name: str
    display_name: str
    tariff_type: str
    price: int
    price_display: str
    price_period: Optional[str] = None
    minutes: int
    minutes_display: str
    subtitle: str
    main_description: Optional[str] = None
    features: List[str]
    is_popular: bool
    button_text: str
    is_current: Optional[bool] = False  # Указывает, является ли тариф текущим для пользователя
    
    class Config:
        from_attributes = True

class TariffsListResponse(BaseModel):
    monthly_plans: List[TariffResponse]
    one_time_packages: List[TariffResponse]
    current_plan: Optional[dict] = None  # Информация о текущем плане пользователя

class EmailEventData(BaseModel):
    event_type: str
    user_id: int
    data: dict
    timestamp: datetime = datetime.now()

class EmailStatus(BaseModel):
    id: int
    to_email: str
    subject: str
    success: bool
    sent_at: datetime
    response_data: Optional[str] = None

class EmailTestRequest(BaseModel):
    to_email: str
    template_type: str = "welcome"  # welcome, password_changed
    test_data: Optional[dict] = None

class EmailServiceStatus(BaseModel):
    service_name: str
    is_configured: bool
    provider: str  # smtp, mailgun, или mock

class EmailHistoryResponse(BaseModel):
    emails: List[EmailStatus]
    total_count: int
    page: int
    per_page: int

class EmailStatsResponse(BaseModel):
    total_emails: int
    successful_emails: int
    failed_emails: int
    success_rate: float
    last_24h_emails: int
    last_7d_emails: int

# Схемы для работы с сообщениями чата
class SessionMessageBase(BaseModel):
    message_type: str  # 'user', 'assistant', 'user_text', 'user_image'
    content: str
    
    # Поля для работы с файлами/изображениями (опциональные)
    file_path: Optional[str] = None
    file_type: Optional[str] = None  # 'screenshot', 'image'
    file_size: Optional[int] = None
    mime_type: Optional[str] = None
    original_filename: Optional[str] = None
    image_width: Optional[int] = None
    image_height: Optional[int] = None

class SessionMessageCreate(SessionMessageBase):
    session_id: int

class SessionMessageResponse(SessionMessageBase):
    id: int
    session_id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

# Схемы для WebSocket сообщений
class WebSocketMessageRequest(BaseModel):
    type: str  # 'text' или 'image'
    content: Optional[str] = None  # Текст сообщения
    image_data: Optional[str] = None  # Base64 данные изображения (для type='image')
    image_filename: Optional[str] = None  # Имя файла изображения

class WebSocketMessageResponse(BaseModel):
    type: str  # 'message', 'error', 'status'
    content: str
    message_id: Optional[int] = None
    timestamp: datetime = datetime.now()
    
    # Дополнительные поля для изображений
    image_saved: Optional[bool] = None
    image_path: Optional[str] = None

# Схемы для детальной истории сессии
class SessionInfoResponse(BaseModel):
    position: str
    goal: str
    created_at: datetime
    closed_at: Optional[datetime] = None
    is_active: bool
    duration_minutes: int

class SessionHistoryStatistics(BaseModel):
    total_messages: int
    candidate_responses: int
    ai_responses: int
    transcriptions: int
    candidate_transcriptions: int

class SessionHistoryResponse(BaseModel):
    session_id: int
    session_info: SessionInfoResponse
    messages: List[SessionMessageResponse]
    statistics: SessionHistoryStatistics
    
    class Config:
        from_attributes = True

# Новые схемы для истории с анализом
class SessionHistoryMessage(BaseModel):
    timestamp: str
    message_type: str
    content: str
    # Поля для изображений
    file_path: Optional[str] = None
    file_type: Optional[str] = None
    image_width: Optional[int] = None
    image_height: Optional[int] = None
    
    class Config:
        from_attributes = True

class QualityAssessment(BaseModel):
    score: int
    reason: str
    examples: List[str] = []

class AnalysisRemark(BaseModel):
    text: str
    reason: str
    examples: List[str] = []

class SessionAnalysisDetails(BaseModel):
    # Общая оценка
    overall_score: float  # Процент правильных ответов по формуле
    total_questions: int
    correct_answers: int
    
    # Оценки навыков
    technical_skills_score: float
    personal_skills_score: float
    
    # Качество ответов
    quality_concrete: QualityAssessment
    quality_completeness: QualityAssessment 
    quality_relevance: QualityAssessment
    
    # Структурированные замечания
    errors: List[AnalysisRemark]
    tips: List[AnalysisRemark]
    strengths: List[AnalysisRemark]
    
    # Дополнительные детали (для совместимости)
    details: Dict[str, Any]
    
    class Config:
        from_attributes = True

class SessionHistoryWithAnalysisResponse(BaseModel):
    interview_history: List[SessionHistoryMessage]  # История интервью: transcription + candidate_trans
    ai_assistant_history: List[SessionHistoryMessage]  # AI Ассистент: user + assistant + user_image
    analysis: Optional[SessionAnalysisDetails] = None
    
    class Config:
        from_attributes = True

# Схемы для работы с минутами
class AddMinutesRequest(BaseModel):
    user_id: int
    minutes: int
    reason: Optional[str] = None  # Причина начисления (опционально)

class AddMinutesResponse(BaseModel):
    success: bool
    message: str
    user_id: int
    minutes_added: int
    total_minutes: int
    previous_minutes: int

class UserMinutesResponse(BaseModel):
    user_id: int
    current_minutes: int
    profile_tariff: str
    email: str
    name: str

# WebSocket схемы для минут
class InsufficientMinutesNotification(BaseModel):
    type: str = "insufficient_minutes"
    message: str
    current_minutes: int
    required_minutes: int = 1

class MinutesDeductedNotification(BaseModel):
    type: str = "minutes_deducted"
    message: str
    remaining_minutes: int
    session_duration_minutes: float

class SessionForcedEndNotification(BaseModel):
    type: str = "session_forced_end"
    message: str = "Session ended due to insufficient minutes"
    reason: str = "no_minutes"

class LowMinutesWarningNotification(BaseModel):
    type: str = "low_minutes_warning"
    message: str
    remaining_minutes: int

# WebSocket схемы для уведомлений о неактивности
class ActivityWarningNotification(BaseModel):
    type: str = "activity_warning"
    message: str
    countdown_seconds: int = 60
    action_required: str = "continue_session"
    timestamp: str

class SessionAutoClosingNotification(BaseModel):
    type: str = "session_auto_closing"
    message: str
    countdown_seconds: int = 10
    timestamp: str

class SessionKeptAliveNotification(BaseModel):
    type: str = "session_kept_alive"
    message: str = "Сессия продлена. Интервью продолжается."
    timestamp: str

class SessionAutoClosedNotification(BaseModel):
    type: str = "session_auto_closed"
    message: str = "Сессия закрыта из-за неактивности"
    reason: str = "inactivity_timeout"
    timestamp: str

# Схема для keep-alive запроса
class KeepSessionAliveRequest(BaseModel):
    action: str = "continue_session"


# ===== БЛОГ СХЕМЫ =====

class BlogCategoryBase(BaseModel):
    name: str
    slug: str
    description: Optional[str] = None
    color: str = "#3B82F6"

class BlogCategoryCreate(BlogCategoryBase):
    pass

class BlogCategory(BlogCategoryBase):
    id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class BlogAuthorBase(BaseModel):
    name: str
    role: Optional[str] = None
    avatar: Optional[str] = None
    bio: Optional[str] = None

class BlogAuthorCreate(BlogAuthorBase):
    pass

class BlogAuthor(BlogAuthorBase):
    id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class BlogTagBase(BaseModel):
    name: str
    slug: str

class BlogTagCreate(BlogTagBase):
    pass

class BlogTag(BlogTagBase):
    id: int
    created_at: datetime
    
    class Config:
        from_attributes = True


class BlogPostBase(BaseModel):
    title: str
    excerpt: str
    content: str
    slug: str
    category_id: int
    author_id: int
    published_at: datetime
    read_time: int = 5
    cover_image: Optional[str] = None
    featured: bool = False

class BlogPostCreate(BlogPostBase):
    tag_ids: Optional[List[int]] = []

class BlogPostCard(BaseModel):
    """Схема для карточки статьи в списке"""
    id: int
    title: str
    excerpt: str
    slug: str
    published_at: datetime
    read_time: int
    cover_image: Optional[str] = None
    featured: bool
    category: "BlogCategory"
    author: "BlogAuthor"
    tags: List["BlogTag"] = []
    
    class Config:
        from_attributes = True

class BlogPostDetail(BlogPostCard):
    """Схема для полной статьи"""
    content: str
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class BlogPostsResponse(BaseModel):
    """Схема ответа для списка статей с пагинацией"""
    posts: List[BlogPostCard]
    total: int
    page: int
    pages: int
    has_next: bool
    has_prev: bool

# Обновляем forward references
BlogPostCard.model_rebuild()
BlogPostDetail.model_rebuild()
BlogPostsResponse.model_rebuild()

# ===== СХЕМЫ ДЛЯ ЛИМИТОВ РЕГИСТРАЦИИ =====

class RegistrationLimitInfo(BaseModel):
    """Информация о лимитах регистрации"""
    current_registrations: int  # Количество регистраций за последние 30 дней
    limit: int  # Максимальный лимит (100)
    remaining: int  # Осталось регистраций
    limit_reached: bool  # Достигнут ли лимит
    contact_email: str  # Email для связи при превышении лимита

class RegistrationLimitReached(BaseModel):
    """Ответ при превышении лимита регистрации"""
    error: str = "registration_limit_reached"
    message: str
    current_registrations: int
    limit: int
    contact_email: str
    retry_after_days: int

class MinutesStatusResponse(BaseModel):
    """Ответ эндпоинта проверки статуса минут пользователя"""
    minutes_remaining: int  # Оставшиеся минуты
    low_minutes: bool  # Флаг низкого количества минут (≤5)
    warning_message: Optional[str] = None  # Сообщение предупреждения, если минут мало


# ===== КОНСТРУКТОР РЕЗЮМЕ СХЕМЫ =====


# ===== КОНСТРУКТОР РЕЗЮМЕ СХЕМЫ =====


# ===== КОНСТРУКТОР РЕЗЮМЕ СХЕМЫ =====

class ResumeStatus(str, Enum):
    DRAFT = "draft"
    COMPLETED = "completed" 
    PUBLISHED = "published"

class EducationType(str, Enum):
    HIGHER = "higher"
    ADDITIONAL = "additional"
    CERTIFICATION = "certification"

class SkillCategory(str, Enum):
    TECHNICAL = "technical"
    SOFT = "soft"
    LANGUAGE = "language"
    OTHER = "other"

class EnhancementType(str, Enum):
    OPTIMIZE = "optimize"
    IMPROVE = "improve"
    EXPAND = "expand"

# === 1. ИМПОРТ РЕЗЮМЕ (ШАГ 1) ===

class ResumeImportResponse(BaseModel):
    success: bool
    resume_id: int  # ID созданного резюме для следующего шага
    has_data: bool  # True если данные успешно распарсились
    message: str
    error: Optional[str] = None

# === 2. ФОРМА РЕДАКТИРОВАНИЯ (ШАГ 2) ===

class PersonalInfoSchema(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    location: Optional[str] = None

class WorkExperienceSchema(BaseModel):
    id: Optional[int] = None
    position: str
    company_name: str
    location: Optional[str] = None
    start_date: date
    end_date: Optional[date] = None
    is_current: bool = False
    description: Optional[str] = None
    enhanced_description: Optional[str] = None

class EducationSchema(BaseModel):
    id: Optional[int] = None
    institution: str
    degree: Optional[str] = None
    field_of_study: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    education_type: EducationType = EducationType.HIGHER
    description: Optional[str] = None

class ResumeSkillSchema(BaseModel):
    id: Optional[int] = None
    skill_name: str
    category: SkillCategory = SkillCategory.TECHNICAL
    proficiency_level: int = 3
    
    @validator('proficiency_level')
    def validate_proficiency(cls, v):
        if v < 1 or v > 5:
            raise ValueError('Proficiency level must be between 1 and 5')
        return v

class ResumeFormData(BaseModel):
    personal_info: Optional[PersonalInfoSchema] = None
    summary: Optional[str] = None
    work_experiences: List[WorkExperienceSchema] = []
    educations: List[EducationSchema] = []
    skills: List[ResumeSkillSchema] = []

class ResumeFormResponse(BaseModel):
    resume_id: int
    personal_info: PersonalInfoSchema
    summary: Optional[str] = None
    work_experiences: List[WorkExperienceSchema] = []
    educations: List[EducationSchema] = []
    skills: List[ResumeSkillSchema] = []

# === 3. ГЕНЕРАЦИЯ РЕЗЮМЕ (ШАГ 3) ===

class ResumeGenerationResponse(BaseModel):
    resume_id: int
    generated_data: Dict[str, Any]  # Полные данные сгенерированного резюме

# === 4. УЛУЧШЕНИЕ ТЕКСТА ===

class TextEnhancementRequest(BaseModel):
    text: str
    enhancement_type: Literal["optimize", "improve", "expand"]
    target_position: Optional[str] = None

class TextEnhancementResponse(BaseModel):
    original_text: str
    enhanced_text: str
    enhancement_type: str

# === 5. ПОЛНАЯ РЕГЕНЕРАЦИЯ ===

class ResumeRegenerateRequest(BaseModel):
    target_position: Optional[str] = None

# === 6. БАЗОВЫЕ СХЕМЫ ===

class ResumeCreateRequest(BaseModel):
    title: str
    full_name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    summary: Optional[str] = None

class ResumeResponse(BaseModel):
    id: int
    user_id: int
    title: Optional[str] = None
    full_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    summary: Optional[str] = None
    status: ResumeStatus
    source_file_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    
    # Связанные данные
    work_experiences: List[WorkExperienceSchema] = []
    educations: List[EducationSchema] = []
    skills: List[ResumeSkillSchema] = []
    
    class Config:
        from_attributes = True

class ResumeListResponse(BaseModel):
    resumes: List[ResumeResponse]
    total: int

# === 7. АНАЛИЗ УНИКАЛЬНОСТИ ===

class UniquenessScoreResponse(BaseModel):
    overall_uniqueness_score: float
    detailed_scores: Dict[str, float]
    recommendations: List[str]
    detection_risk: Literal["low", "medium", "high"]


# === 8. ПРОЕКТЫ ПОДГОТОВКИ К СОБЕСЕДОВАНИЯМ ===

class InterviewProjectCreateRequest(BaseModel):
    vacancy_url: Optional[str] = None
    vacancy_text: Optional[str] = None
    job_title: Optional[str] = None
    company_name: Optional[str] = None
    stage_id: int

class InterviewProjectUpdateRequest(BaseModel):
    vacancy_url: Optional[str] = None
    vacancy_text: Optional[str] = None
    job_title: Optional[str] = None
    stage_id: int

class InterviewProjectCreateResponse(BaseModel):
    success: bool
    message: str
    project_id: int
    generation_status: str  # pending, in_progress, completed, failed
    estimated_completion_time: Optional[int] = None  # Секунды до завершения генерации

class InterviewProjectUpdateResponse(BaseModel):
    success: bool
    message: str

class InterviewerQuestion(BaseModel):
    question: str
    explanation: str

class CandidateQuestion(BaseModel):
    question: str
    explanation: str
    answer: str

class InterviewProjectDetailResponse(BaseModel):
    id: int
    title: str
    stage_name: str
    created_at: datetime
    vacancy_description: Optional[str] = None
    vacancy_url: Optional[str] = None
    interviewer_questions: List[InterviewerQuestion]
    candidate_questions: List[CandidateQuestion]
    generation_status: str  # pending, in_progress, completed, failed
    generation_started_at: Optional[datetime] = None
    generation_completed_at: Optional[datetime] = None
    generation_error: Optional[str] = None

class InterviewProjectListItem(BaseModel):
    id: int
    job_title: str
    company_name: str
    stage_name: str
    stage_id: int
    created_at: datetime
    status: str
    generation_status: str  # pending, in_progress, completed, failed

class InterviewProjectListResponse(BaseModel):
    success: bool
    message: str
    projects: List[InterviewProjectListItem]
    total_count: int

class InterviewProjectDeleteResponse(BaseModel):
    success: bool
    message: str

class InterviewProjectAdvanceStageRequest(BaseModel):
    stage_id: int

class InterviewProjectGenerationStatusResponse(BaseModel):
    success: bool
    message: str
    project_id: int
    generation_status: str  # "pending", "in_progress", "completed", "failed"
    generation_started_at: Optional[datetime] = None
    generation_completed_at: Optional[datetime] = None
    generation_error: Optional[str] = None
    generation_retry_count: int = 0
    questions_count: Optional[Dict[str, int]] = None  # {"interviewer": 5, "candidate": 3}
    estimated_completion_time: Optional[int] = None  # секунды до завершения

class InterviewStageItem(BaseModel):
    id: int
    name: str
    display_name: str
    description: Optional[str] = None
    order_index: int

class InterviewStagesResponse(BaseModel):
    success: bool
    message: str
    stages: List[InterviewStageItem]
    total_count: int

# Rebuild models to resolve forward references
SessionInitResponse.model_rebuild()


