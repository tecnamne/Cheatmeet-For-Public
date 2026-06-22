import os
import logging
import requests
import re
from urllib.parse import urlparse
from pathlib import Path
from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.orm import joinedload
from app.db import get_db
from app.auth import get_current_user_hybrid
from app.models import User, Session as SessionModel, SessionMessage, SessionAnalysis, InterviewProject, InterviewStage
from app.schemas import SessionInitRequest, SessionInitResponse, SessionHistoryResponse, SessionHistoryMessage, SessionAnalysisDetails, SessionHistoryWithAnalysisResponse, GeminiInitRequest, GeminiInitResponse, InterviewProjectListItem, SessionProjectLinkRequest, SessionProjectLinkResponse
from app.gemini_service import GeminiService
from app.websocket_transcription import cleanup_session_chunks
from app.websocket_candidate_transcription import cleanup_candidate_session_chunks
from app.minutes_manager import minutes_manager
from app.amplitude_service import AmplitudeService
from app.amplitude_schemas import (
    SessionCreatedEvent, SessionStartedEvent, SessionCompletedEvent,
    SessionAbandonedEvent, SessionLoadTimeEvent, SessionClosedEvent,
    SessionHistoryViewedEvent, SessionAnalysisViewedEvent, SessionReopenedEvent
)
from datetime import datetime

# Инициализируем Amplitude service
amplitude_service = AmplitudeService()
logger = logging.getLogger(__name__)

def validate_vacancy_url(url: str) -> dict:
    """
    Валидирует URL вакансии и проверяет что содержимое действительно относится к вакансии
    
    Returns:
        dict: {"valid": bool, "content": str, "error": str}
    """
    try:
        # 1. Проверка валидности URL
        parsed = urlparse(url)
        if not all([parsed.scheme, parsed.netloc]):
            return {"valid": False, "content": "", "error": "Неверный формат URL"}
        
        # 2. Проверка что это HTTP/HTTPS
        if parsed.scheme.lower() not in ['http', 'https']:
            return {"valid": False, "content": "", "error": "URL должен использовать HTTP или HTTPS протокол"}
        
        # 3. Загружаем содержимое страницы
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
        
        try:
            response = requests.get(url, headers=headers, timeout=10, allow_redirects=True)
            response.raise_for_status()
        except requests.exceptions.Timeout:
            return {"valid": False, "content": "", "error": "Превышено время ожидания ответа от сервера"}
        except requests.exceptions.ConnectionError:
            return {"valid": False, "content": "", "error": "Не удалось подключиться к указанному URL"}
        except requests.exceptions.HTTPError as e:
            return {"valid": False, "content": "", "error": f"HTTP ошибка: {e.response.status_code}"}
        except Exception as e:
            return {"valid": False, "content": "", "error": f"Ошибка при загрузке страницы: {str(e)}"}
        
        content = response.text
        
        # 4. Проверка что контент не пустой
        if not content or len(content.strip()) < 100:
            return {"valid": False, "content": "", "error": "Содержимое страницы слишком короткое или пустое"}
        
        # 5. Проверка что это действительно вакансия через AI
        try:
            gemini_service = GeminiService()
            
            # Создаем промпт для проверки
            validation_prompt = f"""
            Проанализируй следующий текст веб-страницы и определи, является ли она описанием вакансии/работы.
            
            Критерии для вакансии:
            - Содержит описание должности/позиции
            - Указаны требования к кандидату  
            - Описаны обязанности или задачи
            - Упоминается компания или работодатель
            - Есть информация об условиях работы
            
            НЕ является вакансией:
            - Статьи в Wikipedia
            - Новостные статьи
            - Образовательные материалы
            - Игры или развлечения
            - Общая информация о компаниях
            
            Ответь только JSON в формате:
            {{
                "is_vacancy": true/false,
                "reason": "краткое объяснение решения",
                "detected_position": "название позиции если найдено" или null
            }}
            
            Текст страницы (первые 3000 символов):
            {content[:3000]}
            """
            
            # Отправляем запрос в Gemini для валидации
            validation_result = gemini_service.validate_vacancy_content(validation_prompt)
            
            if not validation_result.get("is_vacancy", False):
                reason = validation_result.get("reason", "содержимое не похоже на вакансию")
                return {"valid": False, "content": "", "error": f"Ссылка не ведет на вакансию: {reason}"}
            
            logger.info(f"URL validation successful: {validation_result.get('detected_position', 'позиция не определена')}")
            
        except Exception as e:
            logger.warning(f"AI validation failed, proceeding anyway: {e}")
            # Если AI валидация не сработала, продолжаем (не блокируем пользователя)
        
        return {"valid": True, "content": content, "error": ""}
        
    except Exception as e:
        return {"valid": False, "content": "", "error": f"Неожиданная ошибка при валидации: {str(e)}"}

def validate_vacancy_with_warnings(url: str) -> dict:
    """
    Валидирует URL вакансии и возвращает предупреждения вместо блокировки
    
    Returns:
        dict: {
            "warning": dict или None,
            "valid": bool,
            "scenario": "empty" | "invalid_content" | "valid"
        }
    """
    try:
        # Сценарий 1: Пустое поле или некорректная ссылка
        if not url or not url.strip():
            return {
                "warning": {
                    "type": "vacancy_warning",
                    "scenario": "empty",
                    "message": "Уважаемый пользователь, вы не указали ссылку на вакансию при инициализации интервью, рекомендуем вам в дальнейшем указывать ссылку на вакансию, это может повысить ориентированность вашего персонального помощника.",
                    "timestamp": datetime.now().isoformat()
                },
                "valid": False,
                "scenario": "empty"
            }
        
        # Проверяем базовый формат URL
        parsed = urlparse(url.strip())
        if not all([parsed.scheme, parsed.netloc]):
            return {
                "warning": {
                    "type": "vacancy_warning", 
                    "scenario": "empty",
                    "message": "Уважаемый пользователь, вы не указали ссылку на вакансию при инициализации интервью, рекомендуем вам в дальнейшем указывать ссылку на вакансию, это может повысить ориентированность вашего персонального помощника.",
                    "timestamp": datetime.now().isoformat()
                },
                "valid": False,
                "scenario": "empty"
            }
        
        # Проверяем протокол
        if parsed.scheme.lower() not in ['http', 'https']:
            return {
                "warning": {
                    "type": "vacancy_warning",
                    "scenario": "empty", 
                    "message": "Уважаемый пользователь, вы не указали ссылку на вакансию при инициализации интервью, рекомендуем вам в дальнейшем указывать ссылку на вакансию, это может повысить ориентированность вашего персонального помощника.",
                    "timestamp": datetime.now().isoformat()
                },
                "valid": False,
                "scenario": "empty"
            }
        
        # Сценарий 2: Ссылка корректная, но содержимое недоступно/не является вакансией
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
        
        try:
            response = requests.get(url.strip(), headers=headers, timeout=10, allow_redirects=True)
            response.raise_for_status()
            content = response.text
            
            # Проверяем, что контент не пустой
            if not content or len(content.strip()) < 100:
                return {
                    "warning": {
                        "type": "vacancy_warning",
                        "scenario": "invalid_content",
                        "message": "Уважаемый пользователь, к сожалению, нам не удалось получить содержимое вашей ссылки или содержимое не относится к вакансии, рекомендуем вам проверить актуальность указанной ссылки.",
                        "timestamp": datetime.now().isoformat()
                    },
                    "valid": False,
                    "scenario": "invalid_content"
                }
            
            # Проверяем через AI, является ли это вакансией
            try:
                gemini_service = GeminiService()
                
                validation_prompt = f"""
                Проанализируй следующий текст веб-страницы и определи, является ли она описанием вакансии/работы.
                
                Критерии для вакансии:
                - Содержит описание должности/позиции
                - Указаны требования к кандидату  
                - Описаны обязанности или задачи
                - Упоминается компания или работодатель
                - Есть информация об условиях работы
                
                НЕ является вакансией:
                - Статьи в Wikipedia
                - Новостные статьи
                - Образовательные материалы
                - Игры или развлечения
                - Общая информация о компаниях
                
                Ответь только JSON в формате:
                {{
                    "is_vacancy": true/false,
                    "reason": "краткое объяснение решения",
                    "detected_position": "название позиции если найдено" или null
                }}
                
                Текст страницы (первые 3000 символов):
                {content[:3000]}
                """
                
                validation_result = gemini_service.validate_vacancy_content(validation_prompt)
                
                if not validation_result.get("is_vacancy", False):
                    return {
                        "warning": {
                            "type": "vacancy_warning",
                            "scenario": "invalid_content",
                            "message": "Уважаемый пользователь, к сожалению, нам не удалось получить содержимое вашей ссылки или содержимое не относится к вакансии, рекомендуем вам проверить актуальность указанной ссылки.",
                            "timestamp": datetime.now().isoformat()
                        },
                        "valid": False,
                        "scenario": "invalid_content"
                    }
                
                logger.info(f"Vacancy validation successful: {validation_result.get('detected_position', 'позиция не определена')}")
                
            except Exception as e:
                logger.warning(f"AI vacancy validation failed: {e}")
                # Если AI валидация не сработала, считаем что всё ок (не блокируем пользователя)
            
            # Всё хорошо - валидная вакансия
            return {
                "warning": None,
                "valid": True,
                "scenario": "valid"
            }
            
        except (requests.exceptions.Timeout, requests.exceptions.ConnectionError, requests.exceptions.HTTPError) as e:
            return {
                "warning": {
                    "type": "vacancy_warning",
                    "scenario": "invalid_content", 
                    "message": "Уважаемый пользователь, к сожалению, нам не удалось получить содержимое вашей ссылки или содержимое не относится к вакансии, рекомендуем вам проверить актуальность указанной ссылки.",
                    "timestamp": datetime.now().isoformat()
                },
                "valid": False,
                "scenario": "invalid_content"
            }
        except Exception as e:
            logger.warning(f"Unexpected error in vacancy validation: {e}")
            return {
                "warning": {
                    "type": "vacancy_warning",
                    "scenario": "invalid_content",
                    "message": "Уважаемый пользователь, к сожалению, нам не удалось получить содержимое вашей ссылки или содержимое не относится к вакансии, рекомендуем вам проверить актуальность указанной ссылки.",
                    "timestamp": datetime.now().isoformat()
                },
                "valid": False,
                "scenario": "invalid_content"
            }
            
    except Exception as e:
        logger.error(f"Critical error in vacancy validation: {e}")
        # При критической ошибке просто пропускаем валидацию
        return {
            "warning": None,
            "valid": True,
            "scenario": "valid"
        }

class SessionManager:
    BASE_DIR = "./app/user_data/users"
    
    @staticmethod
    def create_session_directories(user_id: int, session_id: int) -> Path:
        """
        Создает файловую структуру для сессии пользователя
        
        Структура:
        /app/user_data/users/{user_id}/sessions/{session_id}/
        ├── texts/
        └── chunks/
        """
        try:
            # Базовый путь к пользователю
            user_dir = Path(SessionManager.BASE_DIR) / str(user_id)
            
            # Путь к папке sessions
            sessions_dir = user_dir / "sessions"
            sessions_dir.mkdir(parents=True, exist_ok=True)
            logger.info(f"Created/verified sessions directory: {sessions_dir}")
            
            # Путь к конкретной сессии
            session_dir = sessions_dir / str(session_id)
            session_dir.mkdir(parents=True, exist_ok=True)
            logger.info(f"Created session directory: {session_dir}")
            
            # Создаем подпапки texts и chunks
            texts_dir = session_dir / "texts"
            chunks_dir = session_dir / "chunks"
            
            texts_dir.mkdir(exist_ok=True)
            chunks_dir.mkdir(exist_ok=True)
            
            logger.info(f"Created session subdirectories: {texts_dir}, {chunks_dir}")
            
            return session_dir
            
        except Exception as e:
            logger.error(f"Error creating session directories for user {user_id}, session {session_id}: {e}")
            raise
    
    @staticmethod
    def generate_system_prompt(name: str, experience: str, vacancy: str, position: str, goal: str) -> str:
        """
        Генерирует системный промпт для сессии
        """
        prompt = (
            f"Привет! У меня сейчас будет собеседование на позицию {position}, "
            f"с вакансией ты можешь ознакомиться вот здесь {vacancy} "
            f"цель этого собеседования это {goal}, "
            f"учитывай также информацию о моем опыте {experience}."
        )
        return prompt

async def init_session(
    request: SessionInitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
):
    """
    Инициализация новой сессии пользователя с интеграцией Gemini AI
    
    POST /api/backend/session/init
    """
    try:
        logger.info(f"Starting session initialization for user {request.user_id}")
        
        # Валидация: проверяем существование пользователя
        user = db.query(User).filter(User.id == request.user_id).first()
        if not user:
            logger.warning(f"User not found: {request.user_id}")
            raise HTTPException(
                status_code=404,
                detail=f"Пользователь с ID {request.user_id} не найден"
            )
        
        logger.info(f"Found user: {user.name} (ID: {user.id})")
        
        # Проверяем наличие активных проектов подготовки к интервью
        active_projects = db.query(InterviewProject)\
            .options(joinedload(InterviewProject.current_stage))\
            .filter(
                InterviewProject.user_guid == user.id,
                InterviewProject.status == "active"
            )\
            .order_by(InterviewProject.created_at.desc())\
            .all()
        
        # Формируем список активных проектов
        active_projects_list = []
        for project in active_projects:
            active_projects_list.append(InterviewProjectListItem(
                id=project.id,
                job_title=project.title,
                company_name="Не указана",  # В модели нет company_name
                stage_name=project.current_stage.display_name if project.current_stage else "Не указан",
                stage_id=project.current_stage_id,
                created_at=project.created_at,
                status=project.status
            ))
        
        has_active_projects = len(active_projects_list) > 0
        show_project_selection_modal = has_active_projects
        
        if has_active_projects:
            logger.info(f"Found {len(active_projects_list)} active interview preparation projects for user {user.id}")
        else:
            logger.info(f"No active interview preparation projects found for user {user.id}")
        
        # Валидация URL вакансии с предупреждениями (неблокирующая)
        logger.info(f"Validating vacancy URL: {request.vacancy}")
        vacancy_validation = validate_vacancy_with_warnings(request.vacancy)
        vacancy_warning = vacancy_validation.get("warning")
        
        if vacancy_warning:
            logger.info(f"Vacancy validation warning for user {request.user_id}: {vacancy_validation['scenario']}")
        else:
            logger.info(f"Vacancy URL validation successful: {request.vacancy}")
        
        # Создаем новую сессию в БД
        new_session = SessionModel(
            user_id=request.user_id,
            experience=user.experience,  # Опыт пользователя
            vacancy="",  # Будет заполнено после анализа URL
            vacancy_url=request.vacancy,
            position=request.position,
            goal=request.goal,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        
        # Обрабатываем заметки, если они предоставлены
        if request.notes:
            from app.utils import prepare_notes_for_storage
            notes_data = prepare_notes_for_storage(request.notes)
            new_session.notes = notes_data
            logger.info(f"Added {len(request.notes.notes)} notes to session")
        
        db.add(new_session)
        db.flush()  # Получаем ID сессии без коммита
        
        session_id = new_session.id
        logger.info(f"Created session in DB with ID: {session_id}")
        
        # Создаем файловую структуру
        try:
            session_dir = SessionManager.create_session_directories(request.user_id, session_id)
            logger.info(f"Successfully created directory structure: {session_dir}")
        except Exception as e:
            logger.error(f"Failed to create directories: {e}")
            db.rollback()
            raise HTTPException(
                status_code=500,
                detail=f"Ошибка при создании файловой структуры: {str(e)}"
            )
        
        # Генерируем системный промпт (используем анализ вакансии из Gemini)
        system_prompt = SessionManager.generate_system_prompt(
            name=user.name or "Пользователь",
            experience=user.experience or "Не указан",
            vacancy="Анализ вакансии будет выполнен AI-ментором",
            position=request.position,
            goal=request.goal
        )
        
        # Сохраняем промпт в БД
        new_session.system_prompt = system_prompt
        
        # Коммитим все изменения
        db.commit()
        db.refresh(new_session)
        
        logger.info(f"Session {session_id} successfully initialized for user {request.user_id}")
        
        # Проверяем баланс пользователя для предупреждения о низком количестве минут
        if has_active_projects:
            response_message = f"Сессия инициализирована (ID {session_id}). Найдено {len(active_projects_list)} активных проектов подготовки. Выберите проект для связи с интервью или продолжите без связи."
        else:
            response_message = f"Сессия успешно инициализирована с ID {session_id}. Для запуска AI-ментора используйте эндпоинт /session/init-gemini"
        
        # Трекинг события создания сессии в Amplitude
        try:
            session_created_event = SessionCreatedEvent(
                user_id=str(request.user_id),
                session_id=session_id,
                position=request.position,
                vacancy_url=request.vacancy,
                goal=request.goal
            )
            await amplitude_service.track_event_schema(session_created_event)
            logger.info(f"Session creation tracked in Amplitude for session {session_id}")
        except Exception as e:
            logger.error(f"Failed to track session creation in Amplitude: {str(e)}")
        
        return SessionInitResponse(
            success=True,
            message=response_message,
            session_id=session_id,
            gemini_session_ready=False,
            low_minutes_warning=None,  # Предупреждения теперь проверяются проактивно через /user/minutes-status
            vacancy_warning=vacancy_warning,
            has_active_projects=has_active_projects,
            active_projects=active_projects_list,
            show_project_selection_modal=show_project_selection_modal
        )
        
    except HTTPException:
        # Перебрасываем HTTP исключения как есть
        raise
    except Exception as e:
        logger.error(f"Unexpected error in init_session: {str(e)}", exc_info=True)
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Внутренняя ошибка сервера при инициализации сессии: {str(e)}"
        )

async def init_gemini_session(
    request: GeminiInitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
):
    """
    Инициализация AI-ментора для существующей сессии
    
    POST /api/backend/session/init-gemini
    """
    try:
        logger.info(f"Starting Gemini initialization for session {request.session_id}")
        
        # Получаем сессию из БД
        session = db.query(SessionModel).filter(SessionModel.id == request.session_id).first()
        if not session:
            logger.warning(f"Session not found: {request.session_id}")
            raise HTTPException(
                status_code=404,
                detail=f"Сессия с ID {request.session_id} не найдена"
            )
        
        # Проверяем, что сессия принадлежит текущему пользователю
        if session.user_guid != current_user.guid:
            logger.warning(f"User {current_user.guid} attempted to access session {request.session_id} of user {session.user_guid}")
            raise HTTPException(
                status_code=403,
                detail="Доступ к данной сессии запрещен"
            )
        
        # Проверяем, что Gemini еще не инициализирован
        if session.gemini_session_ready and session.gemini_cache_id:
            logger.info(f"Gemini already initialized for session {request.session_id}")
            
            return GeminiInitResponse(
                success=True,
                message="AI-ментор уже инициализирован для данной сессии",
                gemini_session_ready=True,
                cache_id=session.gemini_cache_id,
                low_minutes_warning=None  # Предупреждения теперь проверяются проактивно через /user/minutes-status
            )
        
        # Получаем пользователя
        user = db.query(User).filter(User.id == session.user_guid).first()
        if not user:
            raise HTTPException(
                status_code=404,
                detail="Пользователь не найден"
            )
        
        # Инициализируем Gemini AI сессию
        try:
            gemini_service = GeminiService()
            gemini_result = gemini_service.initialize_session(
                user_name=user.name or "Пользователь",
                user_guid=session.user_guid,
                vacancy_url=session.vacancy_url,
                position=session.position,
                goal=session.goal,
                db=db
            )
            
            if gemini_result['success'] and gemini_result['cache_id']:
                # Обновляем сессию в БД
                session.gemini_cache_id = gemini_result['cache_id']
                session.gemini_session_ready = True
                session.gemini_created_at = datetime.utcnow()
                
                # Сохраняем анализ вакансии в поле vacancy
                if 'vacancy_analysis' in gemini_result:
                    session.vacancy = gemini_result['vacancy_analysis']
                
                session.updated_at = datetime.utcnow()
                db.commit()
                
                logger.info(f"Gemini session successfully initialized for session {request.session_id}")
                
                # Трекинг события готовности сессии в Amplitude (Gemini готов)
                try:
                    session_started_event = SessionStartedEvent(
                        user_guid=str(session.user_guid),
                        session_id=request.session_id,
                        position=session.position,
                        gemini_cache_ready=True
                    )
                    await amplitude_service.track_event_schema(session_started_event)
                    logger.info(f"Session started tracked in Amplitude for session {request.session_id}")
                except Exception as e:
                    logger.error(f"Failed to track session started in Amplitude: {str(e)}")
                
                return GeminiInitResponse(
                    success=True,
                    message="AI-ментор успешно инициализирован и готов к работе",
                    gemini_session_ready=True,
                    cache_id=gemini_result['cache_id'],
                    low_minutes_warning=None  # Предупреждения теперь проверяются проактивно через /user/minutes-status
                )
            else:
                error_msg = gemini_result.get('error', 'Unknown error')
                logger.warning(f"Gemini session initialization failed for session {request.session_id}: {error_msg}")
                
                return GeminiInitResponse(
                    success=False,
                    message=f"Ошибка инициализации AI-ментора: {error_msg}",
                    gemini_session_ready=False,
                    error=error_msg
                )
                
        except Exception as e:
            logger.error(f"Error initializing Gemini session for session {request.session_id}: {e}")
            return GeminiInitResponse(
                success=False,
                message=f"Внутренняя ошибка при инициализации AI-ментора: {str(e)}",
                gemini_session_ready=False,
                error=str(e)
            )
        
    except HTTPException:
        # Перебрасываем HTTP исключения как есть
        raise
    except Exception as e:
        logger.error(f"Unexpected error in init_gemini_session: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Внутренняя ошибка сервера при инициализации AI-ментора: {str(e)}"
        )

def save_final_transcription(session_id: int, final_text: str, db: Session):
    """
    Сохраняет финальный полный текст транскрипции в сессию.
    """
    try:
        session = db.query(SessionModel).filter(SessionModel.id == session_id).first()
        if not session:
            logger.error(f"Сессия с ID {session_id} не найдена для сохранения транскрипции.")
            return

        session.final_transcription = final_text
        session.updated_at = datetime.utcnow()
        db.commit()
        logger.info(f"Финальная транскрипция для сессии {session_id} успешно сохранена.")

    except Exception as e:
        logger.error(f"Ошибка при сохранении финальной транскрипции для сессии {session_id}: {e}")
        db.rollback()

async def close_session(
    session_id: int, 
    completion_reason: str = "user_closed",
    db: Session = Depends(get_db), 
    current_user: dict = Depends(get_current_user_hybrid)
):
    """
    Закрытие активной сессии пользователя с очисткой Gemini кэша
    """
    try:
        # Получаем активную сессию пользователя
        session = db.query(SessionModel).filter(
            SessionModel.id == session_id,
            SessionModel.user_guid == current_user.guid,
            SessionModel.is_active == True
        ).first()
        
        if not session:
            raise HTTPException(status_code=404, detail="Активная сессия не найдена")
        
        # Очищаем Gemini кэш если он есть
        gemini_cleaned = False
        if session.gemini_cache_id:
            try:
                gemini_service = GeminiService()
                gemini_cleaned = gemini_service.delete_cache(session.gemini_cache_id)
                if gemini_cleaned:
                    logger.info(f"Gemini cache {session.gemini_cache_id} успешно очищен для сессии {session_id}")
                else:
                    logger.warning(f"Не удалось очистить Gemini кэш для сессии {session_id}")
            except Exception as e:
                logger.warning(f"Ошибка при очистке Gemini кэша для сессии {session_id}: {e}")
        
        # Закрываем сессию (НЕ удаляем!)
        session.is_active = False
        session.closed_at = datetime.utcnow()
        session.gemini_session_ready = False  # Принудительно отключаем после закрытия
        session.updated_at = datetime.utcnow()
        
        # Очищаем cache_id только если кэш был успешно удален
        if gemini_cleaned:
            session.gemini_cache_id = None
            
        # Очищаем аудио чанки сессии
        try:
            cleanup_session_chunks(session_id, current_user.guid)
            cleanup_candidate_session_chunks(session_id, current_user.guid)
            logger.info(f"Audio chunks cleaned for session {session_id}")
        except Exception as e:
            logger.warning(f"Failed to cleanup audio chunks for session {session_id}: {e}")
            
        db.commit()
        
        # Запускаем асинхронный анализ интервью БЕЗ ожидания
        import threading
        
        def run_analysis_in_background():
            """Фоновая функция для запуска анализа интервью."""
            try:
                import asyncio
                loop = asyncio.new_event_loop()
                asyncio.set_event_loop(loop)
                loop.run_until_complete(analyze_interview_session_async(
                    session_id=session_id,
                    user_guid=current_user.guid,
                    position=session.position,
                    vacancy_url=session.vacancy_url or session.vacancy
                ))
                loop.close()
            except Exception as e:
                logger.error(f"Background analysis failed for session {session_id}: {e}")
        
        # Запускаем в отдельном потоке
        analysis_thread = threading.Thread(target=run_analysis_in_background, daemon=True)
        analysis_thread.start()
        
        logger.info(f"Сессия {session_id} успешно закрыта пользователем {current_user.guid}. Анализ запущен в фоне.")
        
        # Трекинг события завершения сессии в Amplitude
        try:
            # Вычисляем продолжительность сессии
            duration_minutes = 0.0
            if session.created_at and session.closed_at:
                duration_seconds = (session.closed_at - session.created_at).total_seconds()
                duration_minutes = duration_seconds / 60
            
            # Получаем количество сообщений в сессии для дополнительной статистики
            messages_count = db.query(SessionMessage).filter(SessionMessage.session_id == session_id).count()
            
            if completion_reason == "auto_closed_inactivity":
                # Отправляем событие брошенной сессии
                session_abandoned_event = SessionAbandonedEvent(
                    user_id=str(current_user.guid),
                    session_id=session_id,
                    position=session.position,
                    duration_minutes=duration_minutes,
                    inactivity_minutes=6.0,  # Стандартное время неактивности
                    warning_sent=True
                )
                await amplitude_service.track_event_schema(session_abandoned_event)
                logger.info(f"Session abandoned tracked in Amplitude for session {session_id}")
            else:
                # Отправляем событие завершения сессии
                session_completed_event = SessionCompletedEvent(
                    user_id=str(current_user.guid),
                    session_id=session_id,
                    position=session.position,
                    duration_minutes=duration_minutes,
                    questions_count=messages_count,
                    completion_reason=completion_reason
                )
                await amplitude_service.track_event_schema(session_completed_event)
                logger.info(f"Session completed tracked in Amplitude for session {session_id}")
            
            # Также отправляем общее событие закрытия сессии для унифицированной аналитики
            session_closed_event = SessionClosedEvent(
                user_id=str(current_user.guid),
                session_id=session_id,
                duration_minutes=duration_minutes,
                close_reason=completion_reason,
                messages_count=messages_count
            )
            await amplitude_service.track_event_schema(session_closed_event)
            logger.info(f"Session closed tracked in Amplitude for session {session_id}")
            
        except Exception as e:
            logger.error(f"Failed to track session completion in Amplitude: {str(e)}")
        
        return {
            "success": True,
            "message": f"Сессия {session_id} успешно закрыта",
            "session_id": session_id,
            "closed_at": session.closed_at.isoformat(),
            "gemini_cleaned": gemini_cleaned
        }
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Ошибка при закрытии сессии {session_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Ошибка при закрытии сессии: {str(e)}")

async def get_active_sessions(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user_hybrid)):
    """
    Получение всех активных сессий пользователя с проверкой статуса в Gemini
    """
    try:
        # Получаем сессии, которые помечены как активные в БД
        sessions = db.query(SessionModel).filter(
            SessionModel.user_guid == current_user.guid,
            SessionModel.is_active == True
        ).order_by(SessionModel.created_at.desc()).all()
        
        active_sessions = []
        gemini_service = GeminiService()
        
        for s in sessions:
            # Проверяем реальный статус сессии в Gemini
            gemini_active = False
            if s.gemini_cache_id:
                gemini_active = gemini_service.check_cache_status(s.gemini_cache_id)
                
                # Если кэш неактивен в Gemini, но помечен как активный в БД - обновляем БД
                if not gemini_active and s.gemini_session_ready:
                    logger.warning(f"Сессия {s.id} помечена как готовая, но кэш неактивен в Gemini. Обновляем статус.")
                    s.gemini_session_ready = False
                    s.updated_at = datetime.utcnow()
                    db.commit()
            
            # Добавляем в список активных только если Gemini действительно активен
            if gemini_active:
                # Вычисляем длительность сессии
                duration_minutes = int((datetime.utcnow() - s.created_at).total_seconds() / 60)
                
                active_sessions.append({
                    "id": s.id,
                    "position": s.position,
                    "goal": s.goal,
                    "vacancy_url": s.vacancy_url,
                    "created_at": s.created_at.isoformat(),
                    "duration_minutes": duration_minutes,
                    "gemini_ready": True,  # Если мы здесь, значит Gemini готов
                    "gemini_cache_id": s.gemini_cache_id
                })
        
        logger.info(f"Найдено {len(active_sessions)} активных сессий с Gemini для пользователя {current_user.guid}")
        return {"active_sessions": active_sessions}
        
    except Exception as e:
        logger.error(f"Ошибка при получении активных сессий для пользователя {current_user.guid}: {e}")
        raise HTTPException(status_code=500, detail="Ошибка при получении активных сессий")

async def get_session_history(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user_hybrid)):
    """
    Получение истории завершенных сессий пользователя
    """
    try:
        sessions = db.query(SessionModel).filter(
            SessionModel.user_guid == current_user.guid,
            SessionModel.is_active == False
        ).order_by(SessionModel.closed_at.desc()).all()
        
        closed_sessions = []
        for s in sessions:
            # Вычисляем длительность сессии
            if s.closed_at and s.created_at:
                duration_minutes = int((s.closed_at - s.created_at).total_seconds() / 60)
            else:
                duration_minutes = 0
            
            closed_sessions.append({
                "id": s.id,
                "position": s.position,
                "goal": s.goal,
                "vacancy_url": s.vacancy_url,
                "created_at": s.created_at.isoformat(),
                "closed_at": s.closed_at.isoformat() if s.closed_at else None,
                "duration_minutes": duration_minutes
            })
        
        # Отправляем событие в Amplitude
        try:
            session_history_viewed_event = SessionHistoryViewedEvent(
                user_id=str(current_user.guid),
                total_sessions=len(closed_sessions)
            )
            await amplitude_service.track_event_schema(session_history_viewed_event)
            logger.info(f"Session history viewed tracked in Amplitude for user {current_user.guid}, sessions: {len(closed_sessions)}")
        except Exception as e:
            logger.error(f"Failed to track session history view in Amplitude for user {current_user.guid}: {str(e)}")
        
        return {"closed_sessions": closed_sessions}
        
    except Exception as e:
        logger.error(f"Ошибка при получении истории сессий для пользователя {current_user.guid}: {e}")
        raise HTTPException(status_code=500, detail="Ошибка при получении истории сессий")

async def reopen_session(session_id: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user_hybrid)):
    """
    Продолжение активной сессии пользователя с загрузкой полной истории сообщений
    """
    try:
        # Получаем активную сессию пользователя
        session = db.query(SessionModel).filter(
            SessionModel.id == session_id,
            SessionModel.user_guid == current_user.guid,
            SessionModel.is_active == True
        ).first()
        
        if not session:
            raise HTTPException(status_code=404, detail="Активная сессия не найдена")
        
        # Получаем все сообщения сессии в хронологическом порядке
        messages = db.query(SessionMessage).filter(
            SessionMessage.session_id == session_id
        ).order_by(SessionMessage.created_at.asc()).all()
        
        # Вычисляем длительность сессии
        if session.created_at:
            duration_minutes = int((datetime.utcnow() - session.created_at).total_seconds() / 60)
        else:
            duration_minutes = 0
        
        # Подсчитываем статистику сообщений
        candidate_responses = [msg for msg in messages if msg.message_type == 'candidate_transcription']
        ai_responses = [msg for msg in messages if msg.message_type == 'assistant']
        transcriptions = [msg for msg in messages if msg.message_type == 'transcription']
        user_messages = [msg for msg in messages if msg.message_type == 'user']
        
        # Отправляем событие в Amplitude
        try:
            session_reopened_event = SessionReopenedEvent(
                user_id=str(current_user.guid),
                session_id=session_id,
                time_since_closed=0.0,  # Для активной сессии время = 0
                gemini_restored=session.gemini_session_ready
            )
            await amplitude_service.track_event_schema(session_reopened_event)
            logger.info(f"Session reopen tracked in Amplitude for session {session_id}")
        except Exception as e:
            logger.error(f"Failed to track session reopen in Amplitude for session {session_id}: {str(e)}")
        
        logger.info(f"Возврат в активную сессию {session_id} пользователем {current_user.guid}, загружено {len(messages)} сообщений")
        
        return {
            "success": True,
            "message": f"Возврат в активную сессию {session_id}",
            "session_id": session.id,
            "session_info": {
                "position": session.position,
                "goal": session.goal,
                "vacancy": session.vacancy,
                "vacancy_url": session.vacancy_url,
                "created_at": session.created_at,
                "closed_at": session.closed_at,
                "is_active": session.is_active,
                "duration_minutes": duration_minutes,
                "gemini_session_ready": session.gemini_session_ready,
                "gemini_cache_id": session.gemini_cache_id
            },
            "messages": [
                {
                    "id": msg.id,
                    "session_id": msg.session_id,
                    "message_type": msg.message_type,
                    "content": msg.content,
                    "file_path": msg.file_path,
                    "file_type": msg.file_type,
                    "file_size": msg.file_size,
                    "mime_type": msg.mime_type,
                    "original_filename": msg.original_filename,
                    "image_width": msg.image_width,
                    "image_height": msg.image_height,
                    "created_at": msg.created_at,
                    "updated_at": msg.updated_at
                } for msg in messages
            ],
            "statistics": {
                "total_messages": len(messages),
                "candidate_responses": len(candidate_responses),
                "ai_responses": len(ai_responses),
                "transcriptions": len(transcriptions),
                "candidate_transcriptions": len(candidate_responses),
                "user_messages": len(user_messages)
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Ошибка при возобновлении сессии {session_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Ошибка при возобновлении сессии: {str(e)}")

async def delete_gemini_cache(cache_id: str):
    """
    Удаление кэша из Google Gemini для освобождения ресурсов
    """
    try:
        from app.config import get_external_services_config
        external_config = get_external_services_config()
        api_key = external_config.gemini_api_key
        if not api_key:
            raise ValueError("GEMINI_API_KEY not found in configuration")
        
        headers = {
            'x-goog-api-key': api_key,
            'Content-Type': 'application/json'
        }
        
        # Удаляем кэш через HTTP API
        import requests
        response = requests.delete(
            f'https://generativelanguage.googleapis.com/v1beta/{cache_id}',
            headers=headers,
            timeout=10
        )
        
        if response.status_code == 200:
            logger.info(f"Gemini cached content {cache_id} deleted successfully")
        elif response.status_code == 404:
            logger.warning(f"Gemini cache {cache_id} not found (already deleted)")
        else:
            logger.error(f"Failed to delete Gemini cache {cache_id}: HTTP {response.status_code}")
            raise Exception(f"HTTP {response.status_code}: {response.text}")
        
    except Exception as e:
        logger.error(f"Failed to delete Gemini cache {cache_id}: {e}")
        raise e

async def sync_sessions_with_gemini(db: Session = Depends(get_db)):
    """
    Синхронизация статуса всех активных сессий с Gemini
    Обновляет поле gemini_session_ready для всех сессий в БД
    """
    try:
        # Получаем все сессии, которые помечены как активные
        sessions = db.query(SessionModel).filter(
            SessionModel.is_active == True,
            SessionModel.gemini_cache_id.isnot(None)
        ).all()
        
        gemini_service = GeminiService()
        updated_count = 0
        
        for session in sessions:
            # Проверяем реальный статус в Gemini
            gemini_active = gemini_service.check_cache_status(session.gemini_cache_id)
            
            # Обновляем статус если он изменился
            if session.gemini_session_ready != gemini_active:
                session.gemini_session_ready = gemini_active
                session.updated_at = datetime.utcnow()
                updated_count += 1
                
                logger.info(f"Сессия {session.id}: статус Gemini изменен на {gemini_active}")
        
        if updated_count > 0:
            db.commit()
            logger.info(f"Синхронизировано {updated_count} сессий с Gemini")
        
        return {
            "success": True,
            "message": f"Синхронизировано {updated_count} из {len(sessions)} сессий",
            "updated_sessions": updated_count,
            "total_sessions": len(sessions)
        }
        
    except Exception as e:
        db.rollback()
        logger.error(f"Ошибка при синхронизации сессий с Gemini: {e}")
        raise HTTPException(status_code=500, detail="Ошибка при синхронизации сессий с Gemini")

async def list_gemini_caches():
    """Получить список всех активных кэшей в Gemini через HTTP API"""
    try:
        import requests
        from app.config import get_external_services_config
        
        external_config = get_external_services_config()
        api_key = external_config.gemini_api_key
        if not api_key:
            return {
                "success": False,
                "error": "GEMINI_API_KEY not found in configuration",
                "caches": []
            }
        
        # Прямой HTTP запрос к Gemini API
        headers = {
            'x-goog-api-key': api_key,
            'Content-Type': 'application/json'
        }
        
        response = requests.get(
            'https://generativelanguage.googleapis.com/v1beta/cachedContents',
            headers=headers,
            timeout=10
        )
        
        if response.status_code == 200:
            data = response.json()
            caches = data.get('cachedContents', [])
            
            cache_info = []
            for cache in caches:
                cache_info.append({
                    "name": cache.get('name'),
                    "display_name": cache.get('displayName', 'Unknown'),
                    "model": cache.get('model'),
                    "expire_time": cache.get('expireTime'),
                    "create_time": cache.get('createTime'),
                    "update_time": cache.get('updateTime'),
                    "state": cache.get('state', 'UNKNOWN')
                })
            
            return {
                "success": True,
                "caches": cache_info,
                "total_count": len(cache_info)
            }
        else:
            return {
                "success": False,
                "error": f"HTTP {response.status_code}: {response.text}",
                "caches": []
            }
        
    except Exception as e:
        logger.error(f"Error listing Gemini caches: {e}")
        return {
            "success": False,
            "error": str(e),
            "caches": []
        }

async def debug_active_sessions(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user_hybrid)):
    """Отладочная версия получения активных сессий"""
    try:
        sessions = db.query(SessionModel).filter(
            SessionModel.user_guid == current_user.guid,
            SessionModel.is_active == True
        ).order_by(SessionModel.created_at.desc()).all()
        
        debug_info = []
        gemini_service = GeminiService()
        
        for s in sessions:
            gemini_active = False
            check_error = None
            
            if s.gemini_cache_id:
                try:
                    gemini_active = gemini_service.check_cache_status(s.gemini_cache_id)
                except Exception as e:
                    check_error = str(e)
            
            debug_info.append({
                "session_id": s.id,
                "user_guid": s.user_guid,
                "position": s.position,
                "is_active": s.is_active,
                "gemini_session_ready": s.gemini_session_ready,
                "has_cache_id": s.gemini_cache_id is not None,
                "gemini_cache_id": s.gemini_cache_id,
                "gemini_check_result": gemini_active,
                "check_error": check_error,
                "created_at": s.created_at.isoformat()
            })
        
        return {
            "current_user_id": current_user.guid,
            "sessions_found": len(sessions),
            "debug_info": debug_info
        }
        
    except Exception as e:
        logger.error(f"Debug error: {e}")
        return {"error": str(e)}

async def cleanup_inactive_sessions(db: Session = Depends(get_db)):
    """
    Принудительная очистка устаревших сессий и кэшей
    Находит сессии, которые помечены как активные, но кэши неактивны в Gemini
    """
    try:
        # Получаем все сессии, которые помечены как активные и имеют cache_id
        sessions = db.query(SessionModel).filter(
            SessionModel.is_active == True,
            SessionModel.gemini_cache_id.isnot(None)
        ).all()
        
        gemini_service = GeminiService()
        cleaned_sessions = []
        errors = []
        
        for session in sessions:
            try:
                # Проверяем реальный статус кэша
                gemini_active = gemini_service.check_cache_status(session.gemini_cache_id)
                
                if not gemini_active:
                    # Кэш неактивен - закрываем сессию
                    session.is_active = False
                    session.gemini_session_ready = False
                    session.closed_at = datetime.utcnow()
                    session.updated_at = datetime.utcnow()
                    
                    # Пытаемся удалить кэш (на всякий случай)
                    try:
                        gemini_service.delete_cache(session.gemini_cache_id)
                        session.gemini_cache_id = None
                    except Exception as e:
                        logger.warning(f"Не удалось удалить кэш {session.gemini_cache_id}: {e}")
                    
                    cleaned_sessions.append({
                        "session_id": session.id,
                        "user_guid": session.user_guid,
                        "position": session.position,
                        "created_at": session.created_at.isoformat(),
                        "cache_id": session.gemini_cache_id
                    })
                    
                    logger.info(f"Очищена неактивная сессия {session.id}")
                    
            except Exception as e:
                error_msg = f"Ошибка при очистке сессии {session.id}: {e}"
                logger.error(error_msg)
                errors.append(error_msg)
        
        if cleaned_sessions:
            db.commit()
            logger.info(f"Очищено {len(cleaned_sessions)} неактивных сессий")
        
        return {
            "success": True,
            "message": f"Очищено {len(cleaned_sessions)} неактивных сессий",
            "cleaned_sessions": cleaned_sessions,
            "total_processed": len(sessions),
            "errors": errors
        }
        
    except Exception as e:
        db.rollback()
        logger.error(f"Ошибка при очистке неактивных сессий: {e}")
        raise HTTPException(status_code=500, detail=f"Ошибка при очистке неактивных сессий: {str(e)}")

async def get_session_detailed_history(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
):
    """
    Получение детальной истории конкретной сессии с хронологическим порядком всех сообщений
    
    GET /api/backend/session/{session_id}/history
    """
    try:
        # Получаем сессию и проверяем права доступа
        session = db.query(SessionModel).filter(
            SessionModel.id == session_id,
            SessionModel.user_guid == current_user.guid
        ).first()
        
        if not session:
            raise HTTPException(
                status_code=404,
                detail="Сессия не найдена"
            )
        
        # Получаем все сообщения сессии в хронологическом порядке
        messages = db.query(SessionMessage).filter(
            SessionMessage.session_id == session_id
        ).order_by(SessionMessage.created_at.asc()).all()
        
        # Вычисляем длительность сессии
        if session.closed_at and session.created_at:
            duration_minutes = int((session.closed_at - session.created_at).total_seconds() / 60)
        elif session.created_at:
            duration_minutes = int((datetime.utcnow() - session.created_at).total_seconds() / 60)
        else:
            duration_minutes = 0
        
        # Подсчитываем статистику сообщений
        candidate_responses = [msg for msg in messages if msg.message_type == 'candidate_transcription']
        ai_responses = [msg for msg in messages if msg.message_type == 'assistant']
        transcriptions = [msg for msg in messages if msg.message_type == 'transcription']
        user_messages = [msg for msg in messages if msg.message_type == 'user']
        
        logger.info(f"Получена детальная история сессии {session_id}: {len(messages)} сообщений")
        
        return {
            "session_id": session.id,
            "session_info": {
                "position": session.position,
                "goal": session.goal,
                "created_at": session.created_at,
                "closed_at": session.closed_at,
                "is_active": session.is_active,
                "duration_minutes": duration_minutes
            },
            "messages": [
                {
                    "id": msg.id,
                    "session_id": msg.session_id,
                    "message_type": msg.message_type,
                    "content": msg.content,
                    "file_path": msg.file_path,
                    "file_type": msg.file_type,
                    "file_size": msg.file_size,
                    "mime_type": msg.mime_type,
                    "original_filename": msg.original_filename,
                    "image_width": msg.image_width,
                    "image_height": msg.image_height,
                    "created_at": msg.created_at,
                    "updated_at": msg.updated_at
                } for msg in messages
            ],
            "statistics": {
                "total_messages": len(messages),
                "candidate_responses": len(candidate_responses),
                "ai_responses": len(ai_responses),
                "transcriptions": len(transcriptions),
                "candidate_transcriptions": len(candidate_responses)  # Используем candidate_responses для candidate_transcriptions
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Ошибка при получении детальной истории сессии {session_id}: {e}")
        raise HTTPException(status_code=500, detail="Ошибка при получении истории сессии")

async def analyze_interview_session_async(session_id: int, user_id: int, position: str, vacancy_url: str):
    """Асинхронная функция для анализа интервью после закрытия сессии."""
    try:
        logger.info(f"Starting interview analysis for session {session_id}")
        
        # Создаем новое DB соединение для асинхронной задачи
        db = next(get_db())
        
        try:
            # Проверяем, что анализ еще не существует
            existing_analysis = db.query(SessionAnalysis).filter(
                SessionAnalysis.session_id == session_id
            ).first()
            
            if existing_analysis:
                logger.info(f"Analysis already exists for session {session_id}, skipping")
                return
            
            # Создаем сервис Gemini
            gemini_service = GeminiService()
            
            # Запускаем анализ
            analysis_result = gemini_service.analyze_interview_session(
                session_id=session_id,
                user_id=user_id,
                position=position,
                vacancy_url=vacancy_url,
                db=db
            )
            
            if analysis_result["success"]:
                # Сохраняем результаты анализа
                session_analysis = SessionAnalysis(
                    session_id=session_id,
                    technical_skills_score=analysis_result["technical_skills_score"],
                    personal_skills_score=analysis_result["personal_skills_score"],
                    analysis_details=analysis_result["analysis_details"],
                    created_at=datetime.utcnow()
                )
                
                db.add(session_analysis)
                db.commit()
                
                logger.info(f"Interview analysis completed and saved for session {session_id}")
            else:
                logger.error(f"Interview analysis failed for session {session_id}: {analysis_result.get('error')}")
                
        finally:
            db.close()
            
    except Exception as e:
        logger.error(f"Error in async interview analysis for session {session_id}: {e}")
        import traceback
        logger.error(traceback.format_exc())

async def get_session_history_with_analysis(
    session_id: int, 
    db: Session = Depends(get_db), 
    current_user: dict = Depends(get_current_user_hybrid)
):
    """Получает историю сессии и анализ интервью."""
    try:
        # Проверяем доступ к сессии
        session = db.query(SessionModel).filter(
            SessionModel.id == session_id,
            SessionModel.user_guid == current_user.guid
        ).first()
        
        if not session:
            raise HTTPException(status_code=404, detail="Сессия не найдена")
        
        # Получаем историю сообщений
        messages = db.query(SessionMessage).filter(
            SessionMessage.session_id == session_id
        ).order_by(SessionMessage.created_at.asc()).all()
        
        # Разделяем сообщения на два типа:
        # 1. История интервью - только диалог интервьюер/кандидат
        interview_history = []
        # 2. AI Ассистент - только взаимодействие пользователя с AI
        ai_assistant_history = []
        
        for msg in messages:
            # История интервью: transcription (интервьюер) + candidate_trans (кандидат)
            if msg.message_type in ["transcription", "candidate_trans"]:
                interview_history.append(SessionHistoryMessage(
                    timestamp=msg.created_at.isoformat(),
                    message_type=msg.message_type,
                    content=msg.content,
                    file_path=msg.file_path,
                    file_type=msg.file_type,
                    image_width=msg.image_width,
                    image_height=msg.image_height
                ))
            # AI Ассистент: user (вопросы) + assistant (ответы) + user_image (изображения)  
            elif msg.message_type in ["user", "assistant", "user_image"]:
                ai_assistant_history.append(SessionHistoryMessage(
                    timestamp=msg.created_at.isoformat(),
                    message_type=msg.message_type,
                    content=msg.content,
                    file_path=msg.file_path,
                    file_type=msg.file_type,
                    image_width=msg.image_width,
                    image_height=msg.image_height
                ))
            # Игнорируем системные сообщения: system, minutes_deducted и пр.
        
        # Получаем анализ если он существует
        analysis = db.query(SessionAnalysis).filter(
            SessionAnalysis.session_id == session_id
        ).first()
        
        analysis_data = None
        if analysis:
            # Извлекаем структурированные данные из analysis_details
            details = analysis.analysis_details or {}
            
            # Создаем объекты для качества ответов
            from app.schemas import QualityAssessment, AnalysisRemark
            
            quality_concrete = QualityAssessment(
                score=details.get("quality_concrete", {}).get("score", 0),
                reason=details.get("quality_concrete", {}).get("reason", ""),
                examples=details.get("quality_concrete", {}).get("examples", [])
            )
            
            quality_completeness = QualityAssessment(
                score=details.get("quality_completeness", {}).get("score", 0),
                reason=details.get("quality_completeness", {}).get("reason", ""),
                examples=details.get("quality_completeness", {}).get("examples", [])
            )
            
            quality_relevance = QualityAssessment(
                score=details.get("quality_relevance", {}).get("score", 0),
                reason=details.get("quality_relevance", {}).get("reason", ""),
                examples=details.get("quality_relevance", {}).get("examples", [])
            )
            
            # Создаем объекты для замечаний
            errors = [
                AnalysisRemark(
                    text=error.get("text", ""),
                    reason=error.get("reason", ""),
                    examples=error.get("examples", [])
                ) for error in details.get("errors", [])
            ]
            
            tips = [
                AnalysisRemark(
                    text=tip.get("text", ""),
                    reason=tip.get("reason", ""),
                    examples=tip.get("examples", [])
                ) for tip in details.get("tips", [])
            ]
            
            strengths = [
                AnalysisRemark(
                    text=strength.get("text", ""),
                    reason=strength.get("reason", ""),
                    examples=strength.get("examples", [])
                ) for strength in details.get("strengths", [])
            ]
            
            analysis_data = SessionAnalysisDetails(
                # Общая оценка - берем из корня details, так как Gemini возвращает на верхнем уровне
                overall_score=details.get("overall_score", 0.0),
                total_questions=details.get("total_questions", 0),
                correct_answers=details.get("correct_answers", 0),
                
                # Оценки навыков
                technical_skills_score=analysis.technical_skills_score,
                personal_skills_score=analysis.personal_skills_score,
                
                # Качество ответов
                quality_concrete=quality_concrete,
                quality_completeness=quality_completeness,
                quality_relevance=quality_relevance,
                
                # Структурированные замечания
                errors=errors,
                tips=tips,
                strengths=strengths,
                
                # Для совместимости
                details=details
            )
        
        # Отправляем событие в Amplitude
        try:
            # Вычисляем время с момента завершения сессии
            time_since_completion = None
            if session.closed_at:
                time_since_completion = (datetime.utcnow() - session.closed_at).total_seconds()
            
            session_analysis_viewed_event = SessionAnalysisViewedEvent(
                user_id=str(current_user.guid),
                session_id=session_id,
                time_since_session_completed=time_since_completion
            )
            await amplitude_service.track_event_schema(session_analysis_viewed_event)
            logger.info(f"Session analysis viewed tracked in Amplitude for session {session_id}")
        except Exception as e:
            logger.error(f"Failed to track session analysis view in Amplitude for session {session_id}: {str(e)}")
        
        return SessionHistoryWithAnalysisResponse(
            interview_history=interview_history,
            ai_assistant_history=ai_assistant_history,
            analysis=analysis_data
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting session history with analysis for session {session_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Ошибка получения истории сессии: {str(e)}")

async def get_session_notes(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
):
    """
    Получение заметок для сессии
    
    GET /api/backend/sessions/{session_id}/notes
    """
    try:
        logger.info(f"Getting notes for session {session_id}")
        
        # Проверяем существование сессии и права доступа
        session = db.query(SessionModel).filter(
            SessionModel.id == session_id,
            SessionModel.user_guid == current_user.guid
        ).first()
        
        if not session:
            logger.warning(f"Session {session_id} not found or access denied for user {current_user.guid}")
            raise HTTPException(
                status_code=404,
                detail="Сессия не найдена или доступ запрещен"
            )
        
        # Парсим заметки из БД
        from app.utils import parse_notes_from_storage, format_notes_as_markdown
        from app.schemas import SessionNotesResponse
        
        notes_data = session.notes or {"notes": []}
        notes_container = parse_notes_from_storage(notes_data)
        
        # Форматируем заметки в Markdown
        markdown_content = format_notes_as_markdown(notes_container)
        
        logger.info(f"Successfully retrieved {len(notes_container.notes)} notes for session {session_id}")
        
        return SessionNotesResponse(
            markdown_content=markdown_content
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting notes for session {session_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Ошибка получения заметок: {str(e)}")

async def link_session_to_project(
    request: SessionProjectLinkRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
):
    """
    Связывание сессии интервью с проектом подготовки
    
    POST /api/backend/session/link-project
    """
    try:
        logger.info(f"Linking session {request.session_id} to project {request.project_id} for user {current_user.guid}")
        
        # Проверяем, что сессия существует и принадлежит пользователю
        session = db.query(SessionModel).filter(
            SessionModel.id == request.session_id,
            SessionModel.user_guid == current_user.guid
        ).first()
        
        if not session:
            logger.warning(f"Session {request.session_id} not found or access denied for user {current_user.guid}")
            raise HTTPException(
                status_code=404,
                detail="Сессия не найдена или доступ запрещен"
            )
        
        # Проверяем, что проект существует и принадлежит пользователю
        project = db.query(InterviewProject).filter(
            InterviewProject.id == request.project_id,
            InterviewProject.user_guid == current_user.guid,
            InterviewProject.status == "active"
        ).first()
        
        if not project:
            logger.warning(f"Active project {request.project_id} not found or access denied for user {current_user.guid}")
            raise HTTPException(
                status_code=404,
                detail="Активный проект подготовки не найден или доступ запрещен"
            )
        
        # Проверяем, что сессия еще не связана с проектом
        if session.project_id is not None:
            if session.project_id == request.project_id:
                logger.info(f"Session {request.session_id} already linked to project {request.project_id}")
                return SessionProjectLinkResponse(
                    success=True,
                    message="Сессия уже связана с указанным проектом подготовки",
                    session_id=request.session_id,
                    project_id=request.project_id
                )
            else:
                logger.warning(f"Session {request.session_id} already linked to another project {session.project_id}")
                raise HTTPException(
                    status_code=400,
                    detail="Сессия уже связана с другим проектом подготовки"
                )
        
        # Связываем сессию с проектом
        session.project_id = request.project_id
        session.updated_at = datetime.utcnow()
        
        db.commit()
        
        logger.info(f"Successfully linked session {request.session_id} to project {request.project_id} ('{project.title}') for user {current_user.guid}")
        
        return SessionProjectLinkResponse(
            success=True,
            message=f"Сессия успешно связана с проектом подготовки '{project.title}'",
            session_id=request.session_id,
            project_id=request.project_id
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error linking session {request.session_id} to project {request.project_id}: {e}")
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка при связывании сессии с проектом: {str(e)}"
        )
