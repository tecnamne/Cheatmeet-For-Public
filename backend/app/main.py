from fastapi import FastAPI, WebSocket, Depends, Query, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware
from app.auth import register_user, register_user_form, login, login_with_remember, refresh_access_token, auto_login_with_remember, logout, change_password, google_login, google_callback, google_login_with_remember, google_callback_with_remember, vk_login, vk_callback, forgot_password, reset_password, delete_account, recover_account, delete_account_from_email, check_auth_status, oauth_callback_for_nextauth, verify_token_for_nextauth, get_registration_limit_info, get_registration_stats, cleanup_registration_records, get_current_user_hybrid
from app.profile import get_profile_info, update_profile_info
from app.files import upload_resume, get_current_resume, download_resume, delete_resume, replace_resume, get_user_files
from app.sessions import init_session, init_gemini_session, close_session, get_active_sessions, get_session_history, reopen_session, sync_sessions_with_gemini, list_gemini_caches, debug_active_sessions, get_session_detailed_history, get_session_history_with_analysis, get_session_notes, link_session_to_project
from app.minutes import add_minutes_to_user, get_user_minutes, get_my_minutes, get_user_minutes_admin, get_minutes_status
from app.minutes_manager import minutes_manager
from app.session_activity_manager import activity_manager
from app.amplitude_service import AmplitudeService
from app.utils import health_check
from app.logging_config import logger
from app.config import app_config, get_websocket_config, get_external_services_config
from app.error_middleware import ErrorHandlingMiddleware, setup_exception_handlers
from app.error_handler import create_success_response
from app.websocket_chat import websocket_chat_endpoint
from app.websocket_transcription import transcription_websocket_endpoint
from app.websocket_candidate_transcription import candidate_transcription_websocket_endpoint
from app.db import get_db
from sqlalchemy.orm import Session
from app.tariffs import router as tariffs_router
from app.email_routes import router as email_router
from app.blog import router as blog_router
from app.resume import router as resume_router
from app.projects import router as projects_router
from app.admin_projects import router as admin_projects_router
from app.models import User, Session as SessionModel
from app.auth import get_current_user, get_current_user_hybrid
import os
import asyncio
from dotenv import load_dotenv
# Email imports
from app.email_service import email_service
from app.events import email_event_manager

# Загружаем переменные окружения из .env файла
load_dotenv()
from app.schemas import EmailTestRequest, EmailServiceStatus, SessionHistoryResponse, ForgotPasswordResponse, ResetPasswordResponse, DeleteAccountResponse, RecoverAccountResponse, SessionHistoryWithAnalysisResponse, AddMinutesResponse, UserMinutesResponse, KeepSessionAliveRequest, TokenResponse, LoginWithRememberResponse, MinutesStatusResponse, SessionNotesResponse, SessionProjectLinkRequest, SessionProjectLinkResponse
from app.ws_security.schemas import WSTokenRequest, WSTokenResponse
from app.ws_security.token_service import issue_ws_token

# Sentry импорт и инициализация
from app.sentry_config import init_sentry

# Инициализируем Sentry ДО создания FastAPI app
init_sentry()

app = FastAPI()

# Настраиваем централизованную обработку ошибок
setup_exception_handlers(app)

# Добавляем middleware для обработки ошибок
app.add_middleware(ErrorHandlingMiddleware)

# Middleware для логирования запросов
@app.middleware("http")
async def log_requests(request: Request, call_next):
    # Логируем заголовки для проблемных эндпоинтов
    if any(path in str(request.url) for path in ["/session/", "/files/"]):
        logger.info(f"[REQUEST] {request.method} {request.url}")
        logger.info(f"[REQUEST] Headers: {dict(request.headers)}")
        auth_header = request.headers.get("authorization")
        if auth_header:
            logger.info(f"[REQUEST] Authorization header present: {auth_header[:20]}...")
        else:
            logger.info("[REQUEST] No Authorization header found")
    
    response = await call_next(request)
    return response

# Инициализируем сервисы
amplitude_service = AmplitudeService()

logger.info("FastAPI application starting up")

# Background task для периодической отправки событий в Amplitude
_flush_task = None

async def periodic_amplitude_flush():
    """Периодическая отправка событий в Amplitude"""
    while True:
        try:
            await asyncio.sleep(10)  # Flush каждые 10 секунд
            if amplitude_service.is_enabled():
                await amplitude_service.flush()
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"Error in periodic Amplitude flush: {e}")

# Запускаем мониторинг активности сессий
@app.on_event("startup")
async def startup_event():
    """Инициализация при запуске приложения"""
    global _flush_task
    
    await activity_manager.start_monitoring()
    logger.info("Session activity monitoring started")
    
    # Проверяем статус Amplitude
    if amplitude_service.is_enabled():
        logger.info("Amplitude analytics service enabled")
        # Запускаем background task для периодической отправки событий
        _flush_task = asyncio.create_task(periodic_amplitude_flush())
        logger.info("Amplitude periodic flush task started")
    else:
        logger.warning("Amplitude analytics service disabled")

@app.on_event("shutdown")
async def shutdown_event():
    """Очистка при завершении приложения"""
    global _flush_task
    
    await activity_manager.stop_monitoring()
    logger.info("Session activity monitoring stopped")
    
    # Останавливаем background task и отправляем оставшиеся события в Amplitude
    if _flush_task:
        _flush_task.cancel()
        try:
            await _flush_task
        except asyncio.CancelledError:
            pass
        
    if amplitude_service.is_enabled():
        await amplitude_service.flush()
        logger.info("Amplitude events flushed")

# Настройка CORS из типизированной конфигурации
from app.config import get_cors_config

def get_cors_origins():
    """Получение списка разрешенных origins из типизированной конфигурации"""
    cors_config = get_cors_config()
    return cors_config.origins

def get_cors_methods():
    """Получение списка разрешенных HTTP методов"""
    cors_config = get_cors_config()
    return cors_config.methods

def get_cors_headers():
    """Получение списка разрешенных заголовков"""
    cors_config = get_cors_config()
    return cors_config.headers

# Загружаем CORS настройки
cors_origins = get_cors_origins()
cors_methods = get_cors_methods()
cors_headers = get_cors_headers()

logger.info(f"CORS configured with origins: {cors_origins}")
logger.info(f"CORS methods: {cors_methods}")
logger.info(f"CORS headers: {cors_headers}")

# Добавляем SessionMiddleware для OAuth (должен быть первым!)
session_secret_key = app_config.session_secret_key
if not session_secret_key:
    raise ValueError("SESSION_SECRET_KEY is required in configuration")

app.add_middleware(
    SessionMiddleware,
    secret_key=session_secret_key,
    max_age=3600  # 1 час для OAuth сессии
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=cors_methods,
    allow_headers=cors_headers,
)

# Подключение роутеров
app.include_router(tariffs_router, prefix="/api/backend", tags=["tariffs"])
app.include_router(email_router, prefix="/api/backend/email", tags=["email"])
app.include_router(blog_router, prefix="/api/backend/blog", tags=["blog"])
app.include_router(resume_router)
app.include_router(projects_router)
app.include_router(admin_projects_router)  # Административные эндпоинты для отладки

# Минуты пользователей
app.post("/api/backend/minutes/add", response_model=AddMinutesResponse)(add_minutes_to_user)                           # Административное начисление минут (требует X-Admin-API-Key)
app.get("/api/backend/minutes/user/{user_id}", response_model=UserMinutesResponse)(get_user_minutes)                  # Получение минут пользователя (требует Bearer token)
app.get("/api/backend/minutes/my", response_model=UserMinutesResponse)(get_my_minutes)                                # Получение своих минут (требует Bearer token)
app.get("/api/backend/minutes/admin/user/{user_id}", response_model=UserMinutesResponse)(get_user_minutes_admin)      # Административное получение минут (требует X-Admin-API-Key)
app.get("/api/backend/user/minutes-status", response_model=MinutesStatusResponse)(get_minutes_status)                 # Проактивная проверка статуса минут (требует Bearer token)

# Административные эндпоинты для мониторинга активных сессий
@app.get("/api/backend/admin/active-sessions")
async def get_active_sessions_admin(request: Request):
    """Получение информации об активных сессиях (административный доступ)"""
    from app.auth import verify_admin_api_key
    
    # Проверяем API ключ
    verify_admin_api_key(request)
    
    try:
        active_sessions_info = {}
        
        # Собираем информацию о всех активных пользователях
        for user_id in minutes_manager._active_sessions:
            active_sessions = await minutes_manager.get_user_active_sessions(user_id)
            
            # Получаем информацию о пользователе
            db = next(get_db())
            try:
                user = db.query(User).filter(User.id == user_id).first()
                user_info = {
                    "user_id": user_id,
                    "email": user.email if user else "Unknown",
                    "current_minutes": user.minutes if user else 0,
                    "active_sessions": list(active_sessions),
                    "session_count": len(active_sessions)
                }
                
                # Добавляем информацию о длительности сессий
                session_durations = {}
                for session_id in active_sessions:
                    duration = await minutes_manager.get_session_duration(user_id, session_id)
                    if duration is not None:
                        session_durations[session_id] = round(duration, 2)
                
                user_info["session_durations"] = session_durations
                active_sessions_info[user_id] = user_info
                
            finally:
                db.close()
        
        return {
            "active_users": len(active_sessions_info),
            "total_active_sessions": sum(info["session_count"] for info in active_sessions_info.values()),
            "users": active_sessions_info
        }
        
    except Exception as e:
        logger.error(f"Error getting active sessions: {e}")
        raise HTTPException(status_code=500, detail=f"Error getting active sessions: {str(e)}")

@app.post("/api/backend/admin/force-disconnect/{user_id}")
async def force_disconnect_user_admin(user_id: int, request: Request):
    """Принудительное отключение всех сессий пользователя (административный доступ)"""
    from app.auth import verify_admin_api_key
    
    # Проверяем API ключ
    verify_admin_api_key(request)
    
    try:
        if not minutes_manager.is_user_active(user_id):
            return {"success": False, "message": f"User {user_id} has no active sessions"}
        
        active_sessions = await minutes_manager.get_user_active_sessions(user_id)
        await minutes_manager._force_disconnect_user(user_id)
        
        return {
            "success": True,
            "message": f"User {user_id} forcefully disconnected from {len(active_sessions)} sessions",
            "disconnected_sessions": list(active_sessions)
        }
        
    except Exception as e:
        logger.error(f"Error force disconnecting user {user_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Error force disconnecting user: {str(e)}")

@app.post("/api/backend/admin/set-user-minutes/{user_id}")
async def set_user_minutes_admin(user_id: int, minutes: int, request: Request):
    """Установка точного количества минут пользователя (административный доступ)"""
    from app.auth import verify_admin_api_key
    
    # Проверяем API ключ
    verify_admin_api_key(request)
    
    try:
        db = next(get_db())
        try:
            user = db.query(User).filter(User.id == user_id).first()
            if not user:
                raise HTTPException(status_code=404, detail=f"User {user_id} not found")
            
            old_minutes = user.minutes
            user.minutes = minutes
            db.commit()
            
            logger.info(f"Admin set user {user_id} minutes from {old_minutes} to {minutes}")
            
            return {
                "success": True,
                "message": f"User {user_id} minutes set to {minutes}",
                "old_minutes": old_minutes,
                "new_minutes": minutes
            }
            
        finally:
            db.close()
            
    except Exception as e:
        logger.error(f"Error setting minutes for user {user_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Error setting minutes: {str(e)}")

@app.post("/api/backend/admin/test-minutes-deduction/{user_id}")
async def test_minutes_deduction_admin(user_id: int, request: Request):
    """Тестирование системы списания минут - устанавливает 2 минуты пользователю (административный доступ)"""
    from app.auth import verify_admin_api_key
    
    # Проверяем API ключ
    verify_admin_api_key(request)
    
    try:
        # Устанавливаем 2 минуты для тестирования
        db = next(get_db())
        try:
            user = db.query(User).filter(User.id == user_id).first()
            if not user:
                raise HTTPException(status_code=404, detail=f"User {user_id} not found")
            
            old_minutes = user.minutes
            user.minutes = 2  # Устанавливаем 2 минуты для быстрого тестирования
            db.commit()
            
            # Проверяем активные сессии
            active_sessions = await minutes_manager.get_user_active_sessions(user_id) if minutes_manager.is_user_active(user_id) else set()
            
            logger.info(f"Admin test: Set user {user_id} minutes to 2 for testing. Active sessions: {list(active_sessions)}")
            
            return {
                "success": True,
                "message": f"User {user_id} minutes set to 2 for testing. System will auto-disconnect when minutes reach 0.",
                "old_minutes": old_minutes,
                "new_minutes": 2,
                "active_sessions": list(active_sessions),
                "warning": "User will be disconnected in ~2 minutes if they have active sessions"
            }
            
        finally:
            db.close()
            
    except Exception as e:
        logger.error(f"Error in test minutes deduction for user {user_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Error in test: {str(e)}")

@app.get("/api/backend/admin/session-activity")
async def get_session_activity_admin(request: Request):
    """Получение информации об активности всех сессий (административный доступ)"""
    from app.auth import verify_admin_api_key
    
    # Проверяем API ключ
    verify_admin_api_key(request)
    
    try:
        sessions_activity = {}
        
        # Получаем информацию об активности от activity_manager
        for session_id in activity_manager._activity_timestamps:
            activity_info = await activity_manager.get_session_activity_info(session_id)
            if activity_info:
                # Получаем дополнительную информацию о сессии
                db = next(get_db())
                try:
                    session = db.query(SessionModel).filter(SessionModel.id == session_id).first()
                    if session:
                        user = db.query(User).filter(User.id == session.user_guid).first()
                        activity_info.update({
                            "user_guid": session.user_guid,
                            "user_email": user.email if user else "Unknown",
                            "position": session.position,
                            "created_at": session.created_at.isoformat() if session.created_at else None
                        })
                finally:
                    db.close()
                
                sessions_activity[session_id] = activity_info
        
        return {
            "total_monitored_sessions": len(sessions_activity),
            "sessions": sessions_activity
        }
        
    except Exception as e:
        logger.error(f"Error getting session activity: {e}")
        raise HTTPException(status_code=500, detail=f"Error getting session activity: {str(e)}")

@app.post("/api/backend/admin/test-activity-warning/{session_id}")
async def test_activity_warning_admin(session_id: int, request: Request):
    """Тестирование системы предупреждений о неактивности (административный доступ)"""
    from app.auth import verify_admin_api_key
    
    # Проверяем API ключ
    verify_admin_api_key(request)
    
    try:
        # Проверяем, что сессия отслеживается
        activity_info = await activity_manager.get_session_activity_info(session_id)
        if not activity_info:
            return {
                "success": False,
                "message": f"Session {session_id} is not being monitored for activity"
            }
        
        # Принудительно устанавливаем время последней активности на 5+ минут назад
        from datetime import timedelta, datetime
        past_time = datetime.now() - timedelta(minutes=6)
        
        async with activity_manager._lock:
            activity_manager._activity_timestamps[session_id] = past_time
            activity_manager._session_states[session_id] = "active"  # Сбрасываем состояние
        
        logger.info(f"Admin test: Set session {session_id} last activity to 6 minutes ago for testing")
        
        return {
            "success": True,
            "message": f"Session {session_id} activity set to 6 minutes ago. System will send warning and then auto-close.",
            "test_last_activity": past_time.isoformat(),
            "warning": "Session will receive inactivity warning and be auto-closed in next monitoring cycle (~30 seconds)"
        }
        
    except Exception as e:
        logger.error(f"Error testing activity warning for session {session_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Error in test: {str(e)}")

# Аутентификация для фронтенда
app.post("/api/backend/auth/register")(register_user_form)  # URL параметры версия
app.post("/api/backend/auth/register-json")(register_user)  # JSON версия
app.post("/api/backend/auth/login", response_model=TokenResponse)(login)  # Обычный логин
app.post("/api/backend/auth/login-remember", response_model=LoginWithRememberResponse)(login_with_remember)  # Логин с remember me
app.post("/api/backend/auth/refresh", response_model=TokenResponse)(refresh_access_token)  # Обновление токена
app.post("/api/backend/auth/auto-login", response_model=LoginWithRememberResponse)(auto_login_with_remember)  # Автологин через remember token
app.put("/api/backend/auth/change-password")(change_password)  # Смена пароля
app.post("/api/backend/auth/logout")(logout)  # Выход с отзывом токенов
app.get("/api/backend/auth/status")(check_auth_status)  # Проверка статуса авторизации

# Восстановление пароля
app.post("/api/backend/auth/forgot-password")(forgot_password)  # Запрос на восстановление пароля
app.post("/api/backend/auth/reset-password")(reset_password)  # Сброс пароля по токену

# Удаление и восстановление аккаунта
app.delete("/api/backend/auth/delete-account")(delete_account)  # Удаление аккаунта
app.post("/api/backend/auth/recover-account")(recover_account)  # Восстановление аккаунта
app.delete("/api/backend/auth/delete-account-from-email")(delete_account_from_email)  # DELETE: Удаление аккаунта из email

# Лимиты регистрации
app.get("/api/backend/auth/registration-limit")(get_registration_limit_info)  # Информация о лимитах регистрации
app.get("/api/backend/admin/registration-stats")(get_registration_stats)  # Статистика регистраций (админ)
app.post("/api/backend/admin/registration-cleanup")(cleanup_registration_records)  # Очистка старых записей (админ)

# OAuth аутентификация
app.get("/api/backend/auth/google")(google_login)  # Инициация OAuth с Google
app.get("/api/backend/auth/google/callback")(google_callback)  # Callback от Google
app.get("/api/backend/auth/google/remember")(google_login_with_remember)  # Инициация OAuth с remember me
app.get("/api/backend/auth/google/callback-remember")(google_callback_with_remember)  # Callback с remember me

# VK OAuth аутентификация
app.get("/api/backend/auth/vk")(vk_login)  # Инициация OAuth с VK
app.get("/api/backend/auth/vk/callback")(vk_callback)  # Callback от VK

# NextAuth.js интеграция
app.post("/api/backend/auth/oauth/callback")(oauth_callback_for_nextauth)  # OAuth callback для NextAuth.js
app.post("/api/backend/auth/verify-token")(verify_token_for_nextauth)      # Проверка токенов для NextAuth.js

# Лимиты регистрации
app.get("/api/backend/auth/registration-limits")(get_registration_limit_info)    # Информация о лимитах регистрации
app.get("/api/backend/admin/registration-stats")(get_registration_stats)         # Статистика регистраций (админ)
app.post("/api/backend/admin/registration-cleanup")(cleanup_registration_records) # Очистка записей (админ)

# Профиль - эндпоинты для фронтенда
app.get("/api/backend/profile")(get_profile_info)
app.put("/api/backend/profile")(update_profile_info)

# Файлы - эндпоинты для работы с файлами пользователей
app.get("/api/backend/files")(get_user_files)
app.post("/api/backend/files/upload-resume")(upload_resume)
app.put("/api/backend/files/resume")(replace_resume)
app.get("/api/backend/files/resume")(get_current_resume)
app.get("/api/backend/files/resume/download")(download_resume)
app.delete("/api/backend/files/resume")(delete_resume)

# Сессии - эндпоинты для работы с сессиями
app.post("/api/backend/session/init")(init_session)
app.post("/api/backend/session/init-gemini")(init_gemini_session)
app.delete("/api/backend/session/{session_id}")(close_session)
app.get("/api/backend/session/active")(get_active_sessions)
app.get("/api/backend/session/history")(get_session_history)
app.post("/api/backend/session/{session_id}/reopen")(reopen_session)
app.post("/api/backend/session/sync")(sync_sessions_with_gemini)  # Синхронизация с Gemini
app.get("/api/backend/session/gemini-caches")(list_gemini_caches)  # Список кэшей Gemini
app.get("/api/backend/session/debug")(debug_active_sessions)  # Отладка активных сессий
# Новые эндпоинты для детальной истории и анализа сессий
app.get("/api/backend/session/{session_id}/history", response_model=SessionHistoryResponse)(get_session_detailed_history)
app.get("/api/backend/session/{session_id}/history-analysis", response_model=SessionHistoryWithAnalysisResponse)(get_session_history_with_analysis)
# Эндпоинт для получения заметок сессии
app.get("/api/backend/session/{session_id}/notes", response_model=SessionNotesResponse)(get_session_notes)

# Связывание сессии с проектом подготовки
app.post("/api/backend/session/link-project", response_model=SessionProjectLinkResponse)(link_session_to_project)

# Эндпоинт для продления активности сессии (кнопка "Продолжить")
@app.post("/api/backend/session/{session_id}/keep-alive")
async def keep_session_alive(
    session_id: int,
    request: KeepSessionAliveRequest,
    current_user: User = Depends(get_current_user_hybrid),
    db: Session = Depends(get_db)
):
    """Продление активности сессии при нажатии кнопки 'Продолжить'"""
    try:
        # Проверяем, что сессия принадлежит пользователю
        db = next(get_db())
        try:
            session = db.query(SessionModel).filter(
                SessionModel.id == session_id,
                SessionModel.user_guid == current_user.guid,
                SessionModel.is_active == True
            ).first()
            
            if not session:
                raise HTTPException(
                    status_code=404, 
                    detail="Active session not found or access denied"
                )
            
            # Продлеваем активность сессии
            success = await activity_manager.keep_session_alive(session_id)
            
            if success:
                logger.info(f"User {current_user.guid} kept session {session_id} alive")
                return {
                    "success": True,
                    "message": "Session activity extended successfully",
                    "session_id": session_id
                }
            else:
                return {
                    "success": False,
                    "message": "Session not found in activity monitoring",
                    "session_id": session_id
                }
                
        finally:
            db.close()
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error keeping session {session_id} alive: {e}")
        raise HTTPException(
            status_code=500,
            detail="Failed to extend session activity"
        )

# Эфемерный токен для WebSocket
@app.post("/api/auth/ws-token", response_model=WSTokenResponse)
async def create_ws_token(
    request: WSTokenRequest,
    current_user: User = Depends(get_current_user_hybrid),
    db: Session = Depends(get_db)
):
    """Выдаёт одноразовый короткоживущий токен для подключения по WebSocket.
    Привязан к пользователю, сессии и каналу. TTL по умолчанию 120 секунд.
    """
    # Проверяем, что сессия принадлежит пользователю и активна
    session = db.query(SessionModel).filter(
        SessionModel.id == request.session_id,
        SessionModel.user_guid == current_user.guid,
        SessionModel.is_active == True,
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Active session not found or access denied")

    token = issue_ws_token(current_user.guid, request.session_id, request.channel)
    ws_config = get_websocket_config()
    return WSTokenResponse(token=token, expires_in=ws_config.token_ttl_seconds)

# WebSocket эндпоинт для чата с AI
@app.websocket("/ws/chat/{session_id}")
async def websocket_endpoint(
    websocket: WebSocket, 
    session_id: int, 
    token: str = Query(...)
):
    logger.info(f"=== WebSocket chat endpoint /ws/chat/{session_id} called ===")
    logger.info(f"Client: {websocket.client}, Token: {token[:20]}...")
    await websocket_chat_endpoint(websocket, session_id, token)

# WebSocket эндпоинт для транскрипции
@app.websocket("/ws/transcription/{session_id}")
async def transcription_websocket_endpoint_handler(
    websocket: WebSocket, 
    session_id: int, 
    token: str = Query(...)
):
    logger.info(f"=== WebSocket transcription endpoint /ws/transcription/{session_id} called ===")
    logger.info(f"Client: {websocket.client}, Token: {token[:20]}...")
    await transcription_websocket_endpoint(websocket, session_id, token)

# WebSocket эндпоинт для кандидатской транскрипции
@app.websocket("/ws/candidate-transcription/{session_id}")
async def candidate_transcription_websocket_endpoint_handler(
    websocket: WebSocket, 
    session_id: int, 
    token: str = Query(...)
):
    logger.info(f"=== WebSocket candidate transcription endpoint /ws/candidate-transcription/{session_id} called ===")
    logger.info(f"Client: {websocket.client}, Token: {token[:20]}...")
    await candidate_transcription_websocket_endpoint(websocket, session_id, token)

# Email эндпоинты
@app.post("/api/backend/email/test", response_model=dict)
async def test_email_service(request: EmailTestRequest):
    """Тестирование email-сервиса"""
    try:
        result = email_service.send_test_email(
            to_email=request.to_email,
            template_type=request.template_type,
            test_data=request.test_data
        )
        
        return {
            "success": result.success,
            "message": "Email sent successfully" if result.success else "Failed to send email",
            "email_status": {
                "to_email": result.to_email,
                "subject": result.subject,
                "sent_at": result.sent_at.isoformat(),
                "response_data": result.response_data
            }
        }
    except Exception as e:
        logger.error(f"Email test failed: {str(e)}")
        return {
            "success": False,
            "message": f"Email test failed: {str(e)}",
            "email_status": None
        }

@app.get("/api/backend/email/status", response_model=EmailServiceStatus)
async def get_email_service_status():
    """Получение статуса email-сервиса"""
    return EmailServiceStatus(
        service_name="AI Interview Copilot Email Service",
        is_configured=email_service.is_configured(),
        provider="timeweb_smtp"
    )

@app.get("/api/backend/email/history")
async def get_email_history(limit: int = Query(50, ge=1, le=1000)):
    """Получение истории отправленных email"""
    history = email_event_manager.get_email_history(limit)
    return {
        "emails": [
            {
                "id": email.id,
                "to_email": email.to_email,
                "subject": email.subject,
                "success": email.success,
                "sent_at": email.sent_at.isoformat(),
                "response_data": email.response_data
            }
            for email in history
        ]
    }

@app.get("/api/backend/email/stats")
async def get_email_stats():
    """Получение статистики отправки email"""
    return email_event_manager.get_email_stats()

# Утилиты
app.get("/health")(health_check)

# Тестовый эндпоинт для проверки Sentry
@app.get("/api/backend/test-sentry")
async def test_sentry():
    """Тестирует работу Sentry, вызывая намеренную ошибку"""
    try:
        # Намеренно вызываем ошибку для тестирования Sentry
        1 / 0
    except Exception as e:
        logger.error(f"Тестовая ошибка для Sentry: {e}")
        # Sentry автоматически захватит эту ошибку
        raise e  # Перебрасываем ошибку, чтобы Sentry её поймал
    
    return {"error": "Тестовая ошибка отправлена в Sentry", "success": True}

@app.websocket("/api/backend/chat")
async def chat_websocket(
    websocket: WebSocket,
    db: Session = Depends(get_db),
    room_id: str = Query(..., alias="rid"),
    user_id: str = Query(..., alias="uid"),
):
    await websocket_chat_endpoint(websocket, db, room_id, user_id)

# Amplitude Analytics Admin Endpoints

@app.get("/api/backend/amplitude/status")
async def get_amplitude_status():
    """Получение статуса Amplitude сервиса"""
    external_config = get_external_services_config()
    return {
        "enabled": amplitude_service.is_enabled(),
        "api_key_configured": bool(external_config.amplitude_api_key),
        "server_zone": external_config.amplitude_server_zone.value,
        "batch_size": amplitude_service.batch_size if hasattr(amplitude_service, 'batch_size') else 100,
        "flush_interval": "10 seconds",
        "pending_events": len(amplitude_service.event_queue) if hasattr(amplitude_service, 'event_queue') else 0
    }

@app.post("/api/backend/amplitude/flush")
async def manual_amplitude_flush():
    """Ручная отправка всех накопленных событий в Amplitude"""
    if not amplitude_service.is_enabled():
        raise HTTPException(status_code=400, detail="Amplitude service is not enabled")
    
    try:
        await amplitude_service.flush()
        return {
            "success": True,
            "message": "Amplitude events flushed successfully"
        }
    except Exception as e:
        logger.error(f"Manual Amplitude flush failed: {e}")
        raise HTTPException(status_code=500, detail=f"Flush failed: {str(e)}")

@app.post("/api/backend/amplitude/test-event")
async def send_test_amplitude_event():
    """Отправка тестового события в Amplitude"""
    if not amplitude_service.is_enabled():
        raise HTTPException(status_code=400, detail="Amplitude service is not enabled")
    
    try:
        from app.amplitude_schemas import SystemTestEvent
        
        test_event = SystemTestEvent(
            user_id="test_user_admin",
            test_type="admin_panel",
            test_details={"source": "admin_endpoint", "timestamp": "manual_trigger"}
        )
        
        await amplitude_service.track_event_schema(test_event)
        
        return {
            "success": True,
            "message": "Test event sent to Amplitude",
            "event_type": "system_test",
            "user_id": "test_user_admin"
        }
    except Exception as e:
        logger.error(f"Test Amplitude event failed: {e}")
        raise HTTPException(status_code=500, detail=f"Test event failed: {str(e)}")

@app.post("/api/backend/amplitude/test-real-events")
async def send_test_real_events():
    """Отправка тестовых событий всех типов в Amplitude для проверки"""
    if not amplitude_service.is_enabled():
        raise HTTPException(status_code=400, detail="Amplitude service is not enabled")
    
    try:
        from app.amplitude_schemas import (
            UserRegisteredEvent, UserLoginEvent, SessionCreatedEvent,
            SessionStartedEvent, InterviewStartedEvent, TranscriptionReceivedEvent,
            RegistrationMethod
        )
        
        test_user_id = "test_user_debug_123"
        test_session_id = 999999
        
        # Тестируем события аутентификации
        events_sent = []
        
        # 1. Регистрация пользователя
        reg_event = UserRegisteredEvent(
            user_id=test_user_id,
            email="test@example.com",
            registration_method=RegistrationMethod.EMAIL,
            name="Test User"
        )
        await amplitude_service.track_event_schema(reg_event)
        events_sent.append("user_registered")
        
        # 2. Вход пользователя
        login_event = UserLoginEvent(
            user_id=test_user_id,
            login_method=RegistrationMethod.EMAIL,
            remember_me=False
        )
        await amplitude_service.track_event_schema(login_event)
        events_sent.append("user_login")
        
        # 3. Создание сессии
        session_event = SessionCreatedEvent(
            user_id=test_user_id,
            session_id=test_session_id,
            position="Frontend Developer",
            vacancy_url="https://hh.ru/vacancy/123456",
            goal="Подготовка к собеседованию"
        )
        await amplitude_service.track_event_schema(session_event)
        events_sent.append("session_created")
        
        # 4. Запуск интервью
        interview_event = InterviewStartedEvent(
            user_id=test_user_id,
            session_id=test_session_id,
            connection_type="chat"
        )
        await amplitude_service.track_event_schema(interview_event)
        events_sent.append("interview_started")
        
        # 5. Транскрипция
        transcription_event = TranscriptionReceivedEvent(
            user_id=test_user_id,
            session_id=test_session_id,
            transcription_type="interviewer",
            word_count=25,
            is_final=True
        )
        await amplitude_service.track_event_schema(transcription_event)
        events_sent.append("transcription_received")
        
        return {
            "success": True,
            "message": f"Successfully sent {len(events_sent)} test events to Amplitude",
            "events_sent": events_sent,
            "test_user_id": test_user_id,
            "test_session_id": test_session_id
        }
        
    except Exception as e:
        logger.error(f"Test real events failed: {e}")
        raise HTTPException(status_code=500, detail=f"Test failed: {str(e)}")

@app.get("/api/backend/amplitude/debug")
async def amplitude_debug_info():
    """Получение отладочной информации об Amplitude сервисе"""
    try:
        import os
        
        external_config = get_external_services_config()
        debug_info = {
            "service_enabled": amplitude_service.is_enabled(),
            "api_key_present": bool(external_config.amplitude_api_key),
            "api_key_length": len(external_config.amplitude_api_key or "") if external_config.amplitude_api_key else 0,
            "server_zone": external_config.amplitude_server_zone.value,
            "api_url": amplitude_service.api_url,
            "environment": app_config.environment.value,
            "pending_events": len(amplitude_service.event_queue) if hasattr(amplitude_service, 'event_queue') else 0
        }
        
        # Проверим логи последних отправок
        try:
            import logging
            amplitude_logger = logging.getLogger('app.amplitude_service')
            debug_info["logger_level"] = amplitude_logger.level
            debug_info["logger_handlers"] = [str(h) for h in amplitude_logger.handlers]
        except:
            debug_info["logger_info"] = "Could not get logger info"
        
        return debug_info
        
    except Exception as e:
        logger.error(f"Amplitude debug failed: {e}")
        raise HTTPException(status_code=500, detail=f"Debug failed: {str(e)}")