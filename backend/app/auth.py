from fastapi import Depends, HTTPException, Request, status, Query, Form, Body
from fastapi.responses import RedirectResponse, JSONResponse
from fastapi.security import OAuth2PasswordBearer
from passlib.context import CryptContext
from pydantic import ValidationError
from jose import jwt, JWTError
import jwt as pyjwt  # PyJWT для декодирования id_token
from datetime import datetime, timedelta
from typing import Optional
from app.db import get_db
from sqlalchemy.orm import Session
from app.models import User, OAuthAccount, RefreshToken, RememberToken, PasswordResetToken, EmailDeleteToken
from app.schemas import ChangePasswordRequest, LinkEmailRequest, UserRegisterRequest, TokenResponse, LoginWithRememberResponse, RefreshTokenRequest, LoginRequest, ForgotPasswordRequest, ForgotPasswordResponse, ResetPasswordRequest, ResetPasswordResponse, DeleteAccountRequest, DeleteAccountResponse, RecoverAccountRequest, RecoverAccountResponse, OAuthCallbackRequest, OAuthCallbackResponse, VerifyTokenRequest, VerifyTokenResponse, RegistrationLimitReached
from app.registration_service import RegistrationLimitService
from app.utils import get_registration_limit_config
from app.logging_config import logger
from app.config import get_auth_config, AuthConfig
import hashlib
import secrets
from dotenv import load_dotenv
from authlib.integrations.starlette_client import OAuth
from app.events import send_welcome_email, send_password_changed_email
from app.email_service import EmailService
from app.logging_config import logger
from app.sentry_config import capture_interview_error
from app.amplitude_service import AmplitudeService
from app.amplitude_schemas import (
    UserRegisteredEvent, UserLoginEvent, UserLogoutEvent, 
    PasswordChangedEvent, AccountDeletedEvent, AccountRecoveredEvent,
    ProfileUpdatedEvent,
    RegistrationMethod, EventType
)
import requests
load_dotenv()

# Получаем типизированную конфигурацию аутентификации
auth_config: AuthConfig = get_auth_config()

# Инициализируем Amplitude service
amplitude_service = AmplitudeService()

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/auth/login")

# Используем типизированную конфигурацию вместо прямого обращения к os.getenv
SECRET_KEY = auth_config.secret_key
ALGORITHM = auth_config.algorithm
ADMIN_API_KEY = auth_config.admin_api_key
GOOGLE_CLIENT_ID = auth_config.google_client_id
GOOGLE_CLIENT_SECRET = auth_config.google_client_secret
VK_CLIENT_ID = auth_config.vk_client_id
VK_CLIENT_SECRET = auth_config.vk_client_secret

# Настройки времени жизни токенов из типизированной конфигурации
ACCESS_TOKEN_EXPIRE_MINUTES = auth_config.access_token_expire_minutes
REFRESH_TOKEN_EXPIRE_DAYS = auth_config.refresh_token_expire_days
REMEMBER_TOKEN_EXPIRE_DAYS = auth_config.remember_token_expire_days

# Настройка OAuth с Authlib
oauth = OAuth()
oauth.register(
    name="google",
    client_id=GOOGLE_CLIENT_ID,
    client_secret=GOOGLE_CLIENT_SECRET,
    # Используем прямые endpoint'ы вместо автоматического обнаружения
    authorize_url="https://accounts.google.com/o/oauth2/auth",
    access_token_url="https://oauth2.googleapis.com/token",
    userinfo_endpoint="https://www.googleapis.com/userinfo/v2/me",
    client_kwargs={
        "scope": "openid email profile"
    }
)

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: timedelta):
    to_encode = data.copy()
    expire = datetime.utcnow() + expires_delta
    # Добавляем iat (issued at) для отслеживания времени создания токена
    to_encode.update({"exp": expire, "iat": datetime.utcnow()})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def check_user_authorization_restrictions(user: User) -> dict:
    """
    Проверяет ограничения пользователя для авторизации.
    Возвращает словарь с результатом проверки.
    """
    # Проверяем, что аккаунт не был удален
    if user.deleted_at is not None:
        return {
            "allowed": False,
            "error_type": "deleted_account",
            "status_code": 403,
            "message": "Аккаунт был удален. Хотите восстановить доступ к аккаунту?",
            "action": "recovery_offer"
        }
    
    # Проверяем статус limits - может ли пользователь авторизоваться
    if not user.limits:
        return {
            "allowed": False,
            "error_type": "limits_exceeded",
            "status_code": 200,  # Возвращаем 200 OK для уведомления
            "message": "Уважаемый пользователь, мы рады, что вы решили ознакомиться с нашим сервисом, мы обязательно отправим на указанную вами почту уведомление, когда авторизация будет доступна",
            "action": "queue_notification"
        }
    
    # Все проверки пройдены
    return {
        "allowed": True,
        "error_type": None,
        "status_code": 200,
        "message": None,
        "action": "proceed"
    }

def generate_token_hash(token: str) -> str:
    """Генерирует хеш токена для безопасного хранения в БД"""
    return hashlib.sha256(token.encode()).hexdigest()

def create_refresh_token(user_guid: str, db: Session, device_info: str = None, ip_address: str = None) -> str:
    """Создает refresh token и сохраняет его в БД"""
    # Генерируем случайный токен
    raw_token = secrets.token_urlsafe(64)
    token_hash = generate_token_hash(raw_token)
    
    # Создаем запись в БД
    refresh_token = RefreshToken(
        user_guid=user_guid,
        token_hash=token_hash,
        device_info=device_info,
        ip_address=ip_address,
        expires_at=datetime.utcnow() + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS),
        created_at=datetime.utcnow(),
        is_revoked=False
    )
    
    db.add(refresh_token)
    db.commit()
    
    return raw_token

def create_remember_token(user_guid: str, db: Session, device_fingerprint: str = None, 
                         ip_address: str = None, user_agent: str = None) -> str:
    """Создает remember token и сохраняет его в БД"""
    # Генерируем случайный токен
    raw_token = secrets.token_urlsafe(64)
    token_hash = generate_token_hash(raw_token)
    
    # Создаем запись в БД
    remember_token = RememberToken(
        user_guid=user_guid,
        token_hash=token_hash,
        device_fingerprint=device_fingerprint,
        ip_address=ip_address,
        user_agent=user_agent,
        expires_at=datetime.utcnow() + timedelta(days=REMEMBER_TOKEN_EXPIRE_DAYS),
        created_at=datetime.utcnow(),
        is_revoked=False
    )
    
    db.add(remember_token)
    db.commit()
    
    return raw_token

def verify_refresh_token(token: str, db: Session) -> Optional[User]:
    """Проверяет refresh token и возвращает пользователя"""
    token_hash = generate_token_hash(token)
    
    refresh_token = db.query(RefreshToken).filter(
        RefreshToken.token_hash == token_hash,
        RefreshToken.is_revoked == False,
        RefreshToken.expires_at > datetime.utcnow()
    ).first()
    
    if not refresh_token:
        return None
    
    # Обновляем время последнего использования
    refresh_token.last_used_at = datetime.utcnow()
    db.commit()
    
    # Возвращаем пользователя
    return db.query(User).filter(User.guid == refresh_token.user_guid).first()

def verify_remember_token(token: str, db: Session) -> Optional[User]:
    """Проверяет remember token и возвращает пользователя"""
    token_hash = generate_token_hash(token)
    
    remember_token = db.query(RememberToken).filter(
        RememberToken.token_hash == token_hash,
        RememberToken.is_revoked == False,
        RememberToken.expires_at > datetime.utcnow()
    ).first()
    
    if not remember_token:
        return None
    
    # Обновляем время последнего использования
    remember_token.last_used_at = datetime.utcnow()
    db.commit()
    
    # Возвращаем пользователя
    return db.query(User).filter(User.guid == remember_token.user_guid).first()

def revoke_user_tokens(user_guid: str, db: Session):
    """Отзывает все токены пользователя"""
    # Отзываем refresh токены
    db.query(RefreshToken).filter(RefreshToken.user_guid == user_guid).update({"is_revoked": True})
    # Отзываем remember токены
    db.query(RememberToken).filter(RememberToken.user_guid == user_guid).update({"is_revoked": True})
    
    # Обновляем время последнего logout для отзыва access токенов
    db.query(User).filter(User.guid == user_guid).update({"logged_out_at": datetime.utcnow()})
    
    db.commit()

async def get_current_user(request: Request, db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    # Пробуем получить токен из разных источников
    # Сначала Authorization header
    auth_header = request.headers.get("authorization")
    auth_token = None
    
    if auth_header and auth_header.startswith("Bearer "):
        auth_token = auth_header[7:]  # Убираем "Bearer "
        logger.info("[AUTH] Using token from Authorization header")
    else:
        # Если нет Authorization header, пробуем cookies
        auth_token = request.cookies.get("authToken") or request.cookies.get("access_token")
        if auth_token:
            logger.info("[AUTH] Using token from cookies")
    
    if not auth_token or auth_token == "None":
        logger.warning("[AUTH] No valid token found in headers or cookies")
        raise credentials_exception
    
    try:
        logger.info(f"[AUTH] Attempting to validate token: {auth_token[:20]}...")
        payload = jwt.decode(auth_token, SECRET_KEY, algorithms=[ALGORITHM])
        user_guid: Optional[str] = payload.get("sub")
        if user_guid is None:
            logger.warning("[AUTH] Token missing 'sub' field")
            raise credentials_exception
        user_guid = str(user_guid).strip()
        if not user_guid:
            logger.warning("[AUTH] Token 'sub' field is empty after normalization")
            raise credentials_exception
        logger.info(f"[AUTH] Token validated for user_guid: {user_guid}")
        
        # Получаем iat (issued at) из токена
        iat = payload.get("iat")
        if iat is None:
            logger.warning("[AUTH] Token missing 'iat' field")
            raise credentials_exception
        
        # Преобразуем iat в datetime
        token_issued_at = datetime.utcfromtimestamp(iat)
        logger.info(f"[AUTH] Token issued at: {token_issued_at}")
        
    except JWTError as e:
        logger.error(f"[AUTH] JWT decode error: {str(e)}")
        raise credentials_exception
    except Exception as e:
        logger.error(f"[AUTH] Unexpected error during token validation: {str(e)}")
        raise credentials_exception
    
    user = db.query(User).filter(User.guid == user_guid).first()
    if user is None:
        logger.warning(f"[AUTH] User not found in database: {user_guid}")
        raise credentials_exception
    
    logger.info(f"[AUTH] User found: {user.email}, user_guid: {user.guid}")
    
    # Проверяем ограничения пользователя
    auth_check = check_user_authorization_restrictions(user)
    if not auth_check["allowed"]:
        logger.warning(f"[AUTH] User authorization restricted: {auth_check}")
        if auth_check["error_type"] == "deleted_account":
            raise HTTPException(
                status_code=auth_check["status_code"],
                detail=auth_check["message"]
            )
        elif auth_check["error_type"] == "limits_exceeded":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=auth_check["message"]
            )
    
    # Проверяем, что токен был выдан после последнего logout
    if user.logged_out_at is not None and token_issued_at < user.logged_out_at:
        logger.warning(f"[AUTH] Token issued before logout: token_issued={token_issued_at}, logged_out={user.logged_out_at}")
        raise credentials_exception
    
    logger.info(f"[AUTH] Successfully authenticated user: {user.email}")
    return user

async def get_current_user_optional(request: Request, db: Session = Depends(get_db)):
    """
    Получение текущего пользователя (опционально).
    Возвращает пользователя если токен валидный, иначе None.
    """
    authorization = request.headers.get("Authorization")
    if not authorization or not authorization.startswith("Bearer "):
        return None

    token = authorization.split(" ")[1]

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_guid: Optional[str] = payload.get("sub")
        if not user_guid:
            return None
        user_guid = user_guid.strip()
        if not user_guid:
            return None

        user = db.query(User).filter(User.guid == user_guid).first()
        if user:
            auth_check = check_user_authorization_restrictions(user)
            if auth_check["allowed"]:
                return user
        return None
    except Exception:
        return None


async def get_current_user_from_cookies(request: Request, db: Session = Depends(get_db)):
    """
    Получение текущего пользователя из HTTP-Only cookies.
    Поддерживает как access_token, так и refresh_token из cookies.
    """
    # Сначала пробуем access_token из cookies
    access_token = request.cookies.get("access_token")

    if access_token:
        try:
            payload = jwt.decode(access_token, SECRET_KEY, algorithms=[ALGORITHM])
            user_guid: Optional[str] = payload.get("sub")
            if user_guid:
                user_guid = user_guid.strip()

                # Получаем iat (issued at) из токена
                iat = payload.get("iat")
                if iat:
                    token_issued_at = datetime.utcfromtimestamp(iat)

                    user = db.query(User).filter(User.guid == user_guid).first()
                    if user:
                        # Проверяем ограничения пользователя
                        auth_check = check_user_authorization_restrictions(user)
                        if auth_check["allowed"]:
                            # Проверяем, что токен был выдан после последнего logout
                            if user.logged_out_at is None or token_issued_at >= user.logged_out_at:
                                return user
        except JWTError:
            logger.warning("Invalid access_token in cookies")
        except Exception as e:
            logger.warning(f"Error validating access_token from cookies: {e}")

    # Если access_token не работает, пробуем refresh_token
    refresh_token = request.cookies.get("refresh_token")
    if refresh_token:
        user = verify_refresh_token(refresh_token, db)
        if user:
            # Проверяем ограничения пользователя
            auth_check = check_user_authorization_restrictions(user)
            if auth_check["allowed"]:
                logger.info(f"User {user.email} authenticated via refresh token from cookies")
                return user

    # Если ничего не работает, пробуем remember_token
    remember_token = request.cookies.get("remember_token")
    if remember_token:
        user = verify_remember_token(remember_token, db)
        if user:
            # Проверяем ограничения пользователя
            auth_check = check_user_authorization_restrictions(user)
            if auth_check["allowed"]:
                logger.info(f"User {user.email} authenticated via remember token from cookies")
                return user

    return None

async def check_auth_status(request: Request, db: Session = Depends(get_db)):
    """
    Эндпоинт для проверки статуса авторизации через cookies
    """
    user = await get_current_user_from_cookies(request, db)
    
    if user:
        return {
            "authenticated": True,
            "user": {
                "guid": user.guid,
                "email": user.email,
                "name": user.name,
                "avatar_url": user.avatar_url
            }
        }
    else:
        return {
            "authenticated": False,
            "user": None
        }

async def google_login(request: Request):
    redirect_uri = "https://interview-copilot.example.com/api/backend/auth/google/callback"
    return await oauth.google.authorize_redirect(request, redirect_uri)

async def google_login_with_remember(request: Request):
    """Инициация Google OAuth с поддержкой remember me"""
    redirect_uri = "https://interview-copilot.example.com/api/backend/auth/google/callback-remember"
    return await oauth.google.authorize_redirect(request, redirect_uri)

async def google_callback(request: Request, db: Session = Depends(get_db)):
    try:
        token = await oauth.google.authorize_access_token(request)
        
        # В новой версии данные пользователя могут быть в id_token или нужно делать отдельный запрос
        user_info = None
        
        # Сначала пробуем получить из userinfo (если есть)
        if "userinfo" in token:
            user_info = token["userinfo"]
        
        # Если нет userinfo, пробуем извлечь из id_token
        if not user_info and "id_token" in token:
            try:
                # Декодируем id_token без верификации (Google уже проверил)
                user_info = pyjwt.decode(token["id_token"], options={"verify_signature": False})
            except Exception as e:
                logger.warning(f"Failed to decode id_token: {e}")
        
        # Если всё ещё нет данных, делаем запрос к userinfo endpoint
        if not user_info:
            resp = await oauth.google.get("https://www.googleapis.com/userinfo/v2/me", token=token)
            user_info = resp.json()
        
        if not user_info:
            logger.error(f"Failed to get user info. Token content: {token}")
            raise HTTPException(status_code=400, detail="Failed to fetch user info")

        email = user_info.get("email")
        name = user_info.get("name")
        image = user_info.get("picture")
        provider_id = user_info.get("sub")  # Google ID

        if not email or not provider_id:
            logger.error(f"Missing required user info. Email: {email}, Provider ID: {provider_id}")
            raise HTTPException(status_code=400, detail="Missing required user information")

        # Проверка или создание пользователя
        user = db.query(User).filter(User.email == email).first()
        if not user:
            # Проверяем лимит регистраций для OAuth тоже
            registration_service = RegistrationLimitService(db)
            can_authorize, limit_info = registration_service.check_registration_limit()
            
            user = User(
                email=email, 
                name=name, 
                avatar_url=image, 
                limits=can_authorize,  # True если лимит не превышен, False если превышен
                profile_tariff='Pro',
                created_at=datetime.utcnow(), 
                updated_at=datetime.utcnow()
            )
            db.add(user)
            db.commit()
            db.refresh(user)
            
            # Отправляем приветственное письмо для новых пользователей
            try:
                send_welcome_email(user.email, user.name, user.guid)
            except Exception as e:
                logger.warning(f"Failed to send welcome email to {user.email}: {e}")
        else:
            user.name = name
            user.avatar_url = image
            user.updated_at = datetime.utcnow()
            db.commit()

        # Проверка или создание OAuth аккаунта
        oauth_account = db.query(OAuthAccount).filter(OAuthAccount.provider_id == provider_id).first()
        if not oauth_account:
            oauth_account = OAuthAccount(user_guid=user.guid, provider="google", provider_id=provider_id, created_at=datetime.utcnow())
            db.add(oauth_account)
            db.commit()

        # Проверяем ограничения пользователя
        auth_check = check_user_authorization_restrictions(user)
        if not auth_check["allowed"]:
            if auth_check["error_type"] == "deleted_account":
                # Перенаправляем на страницу восстановления аккаунта
                frontend_url = "https://interview-copilot.example.com/auth-recovery"
                response = RedirectResponse(url=frontend_url, status_code=302)
                return response
            elif auth_check["error_type"] == "limits_exceeded":
                # Перенаправляем на страницу с сообщением о том, что авторизация недоступна
                frontend_url = "https://interview-copilot.example.com/auth-pending"
                response = RedirectResponse(url=frontend_url, status_code=302)
                return response

        # Генерация JWT (теперь используем GUID)
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(data={"sub": str(user.guid)}, expires_delta=access_token_expires)
        
        # Создаем refresh token
        refresh_token = create_refresh_token(user.guid, db)

        # Создаем ответ с редиректом на dashboard
        frontend_url = "https://interview-copilot.example.com/dashboard?auth_success=true"
        response = RedirectResponse(url=frontend_url, status_code=302)
        
        # Устанавливаем HTTP-Only cookies с токенами (безопасно)
        response.set_cookie(
            key="access_token",
            value=access_token,
            max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60,  # В секундах
            httponly=True,
            secure=True,  # Только по HTTPS
            samesite="lax"
        )
        
        response.set_cookie(
            key="refresh_token", 
            value=refresh_token,
            max_age=REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,  # В секундах
            httponly=True,
            secure=True,
            samesite="lax"
        )
        
        # Устанавливаем дополнительную cookie с информацией о пользователе (не HTTP-Only, для JS)
        user_info_cookie = {
            "guid": user.guid,
            "email": user.email,
            "name": user.name,
            "avatar_url": user.avatar_url
        }
        
        response.set_cookie(
            key="user_info",
            value=str(user_info_cookie).replace("'", '"'),  # JSON-like строка
            max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            secure=True,
            samesite="lax"
        )
        
        logger.info(f"Google OAuth successful for user {user.email} (GUID: {user.guid})")
        return response
        
    except Exception as e:
        logger.error(f"Google OAuth callback error: {e}")
        
        # Отправляем детальную информацию об ошибке в Sentry
        capture_interview_error(
            error_type="google_oauth_callback_error",
            session_id=None,
            user_id=None,
            error_message=str(e),
            error_type_class=type(e).__name__,
            request_url=str(request.url) if request else None,
            request_headers=dict(request.headers) if request else None
        )
        
        # Создаем безопасное сообщение для пользователя (без технических деталей)
        user_safe_message = "Ошибка авторизации через Google"
        if "timeout" in str(e).lower():
            user_safe_message = "Превышено время ожидания авторизации"
        elif "connection" in str(e).lower():
            user_safe_message = "Ошибка соединения с сервисом авторизации"
        elif "token" in str(e).lower():
            user_safe_message = "Ошибка получения токена авторизации"
        
        # В случае ошибки перенаправляем на главную страницу с параметром ошибки
        error_url = f"https://interview-copilot.example.com/dashboard?auth_error=true&message={user_safe_message}"
        return RedirectResponse(url=error_url, status_code=302)

async def google_callback_with_remember(request: Request, remember_me: bool = Query(False), db: Session = Depends(get_db)):
    """Google OAuth callback с поддержкой remember me"""
    try:
        # Логируем начало процесса для отладки
        logger.info(f"Starting Google OAuth callback with remember_me={remember_me}")
        
        # Получаем токен от Google OAuth
        try:
            token = await oauth.google.authorize_access_token(request)
            logger.debug(f"Successfully received token from Google OAuth")
        except Exception as token_error:
            logger.error(f"Failed to authorize access token: {token_error}")
            capture_interview_error(
                error_type="google_oauth_token_error",
                session_id=None,
                user_id=None,
                error_message=str(token_error),
                error_type_class=type(token_error).__name__,
                request_url=str(request.url),
                stage="token_authorization"
            )
            raise HTTPException(status_code=400, detail="Failed to authorize access token")
        
        # В новой версии данные пользователя могут быть в id_token или нужно делать отдельный запрос
        user_info = None
        
        # Сначала пробуем получить из userinfo (если есть)
        if "userinfo" in token:
            user_info = token["userinfo"]
        
        # Если нет userinfo, пробуем извлечь из id_token
        if not user_info and "id_token" in token:
            try:
                # Декодируем id_token без верификации (Google уже проверил)
                user_info = pyjwt.decode(token["id_token"], options={"verify_signature": False})
            except Exception as e:
                logger.warning(f"Failed to decode id_token: {e}")
        
        # Если всё ещё нет данных, делаем запрос к userinfo endpoint
        if not user_info:
            try:
                logger.debug("Making request to Google userinfo endpoint")
                resp = await oauth.google.get("https://www.googleapis.com/userinfo/v2/me", token=token)
                user_info = resp.json()
                logger.debug(f"Successfully received user info from Google API")
            except Exception as userinfo_error:
                logger.error(f"Failed to get user info from Google API: {userinfo_error}")
                capture_interview_error(
                    error_type="google_oauth_userinfo_error",
                    session_id=None,
                    user_id=None,
                    error_message=str(userinfo_error),
                    error_type_class=type(userinfo_error).__name__,
                    stage="userinfo_request"
                )
                raise HTTPException(status_code=400, detail="Failed to fetch user info from Google")
        
        if not user_info:
            logger.error(f"Failed to get user info. Token content: {token}")
            capture_interview_error(
                error_type="google_oauth_empty_userinfo",
                session_id=None,
                user_id=None,
                token_keys=list(token.keys()) if token else [],
                stage="userinfo_validation"
            )
            raise HTTPException(status_code=400, detail="Failed to fetch user info")

        email = user_info.get("email")
        name = user_info.get("name")
        image = user_info.get("picture")
        provider_id = user_info.get("sub")  # Google ID

        if not email or not provider_id:
            logger.error(f"Missing required user info. Email: {email}, Provider ID: {provider_id}")
            capture_interview_error(
                error_type="google_oauth_missing_userinfo",
                session_id=None,
                user_id=None,
                has_email=bool(email),
                has_provider_id=bool(provider_id),
                user_info_keys=list(user_info.keys()) if user_info else [],
                stage="userinfo_validation"
            )
            raise HTTPException(status_code=400, detail="Missing required user information")

        # Проверка или создание пользователя

        # Проверка или создание пользователя
        user = db.query(User).filter(User.email == email).first()
        is_new_user = False
        if not user:
            try:
                logger.debug(f"Creating new user with email: {email}")
                
                # Проверяем лимит регистраций для OAuth тоже
                registration_service = RegistrationLimitService(db)
                can_authorize, limit_info = registration_service.check_registration_limit()
                
                user = User(
                    email=email, 
                    name=name, 
                    avatar_url=image, 
                    limits=can_authorize,  # True если лимит не превышен, False если превышен
                    profile_tariff='Pro',
                    created_at=datetime.utcnow(), 
                    updated_at=datetime.utcnow()
                )
                db.add(user)
                db.commit()
                db.refresh(user)
                is_new_user = True
                logger.info(f"Successfully created new user with ID: {user.id}")
                
                # Отправляем приветственное письмо для новых пользователей
                try:
                    send_welcome_email(user.email, user.name, user.guid)
                except Exception as e:
                    logger.warning(f"Failed to send welcome email to {user.email}: {e}")
                    
                # Трекинг регистрации через Google в Amplitude
                try:
                    user_registered_event = UserRegisteredEvent(
                        user_id=str(user.guid),
                        registration_method=RegistrationMethod.GOOGLE,
                        email=user.email,
                        name=user.name
                    )
                    await amplitude_service.track_event_schema(user_registered_event)
                    logger.info(f"Google OAuth registration tracked in Amplitude for user {user.guid}")
                except Exception as e:
                    logger.error(f"Failed to track Google OAuth registration in Amplitude: {str(e)}")
                    
            except Exception as db_error:
                logger.error(f"Database error while creating user: {db_error}")
                capture_interview_error(
                    error_type="google_oauth_db_error",
                    session_id=None,
                    user_id=None,
                    email=email,
                    error_message=str(db_error),
                    error_type_class=type(db_error).__name__,
                    stage="user_creation"
                )
                db.rollback()
                raise HTTPException(status_code=500, detail="Database error during user creation")
        else:
            user.name = name
            user.avatar_url = image
            user.updated_at = datetime.utcnow()
            db.commit()

        # Проверка или создание OAuth аккаунта
        oauth_account = db.query(OAuthAccount).filter(OAuthAccount.provider_id == provider_id).first()
        if not oauth_account:
            oauth_account = OAuthAccount(user_guid=user.guid, provider="google", provider_id=provider_id, created_at=datetime.utcnow())
            db.add(oauth_account)
            db.commit()

        # Проверяем ограничения пользователя
        auth_check = check_user_authorization_restrictions(user)
        if not auth_check["allowed"]:
            if auth_check["error_type"] == "deleted_account":
                # Перенаправляем на страницу восстановления аккаунта
                frontend_url = "https://interview-copilot.example.com/auth-recovery"
                response = RedirectResponse(url=frontend_url, status_code=302)
                return response
            elif auth_check["error_type"] == "limits_exceeded":
                # Перенаправляем на страницу с сообщением о том, что авторизация недоступна
                frontend_url = "https://interview-copilot.example.com/auth-pending"
                response = RedirectResponse(url=frontend_url, status_code=302)
                return response

        # Генерация токенов
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(data={"sub": str(user.guid)}, expires_delta=access_token_expires)
        
        # Создаем refresh token
        refresh_token = create_refresh_token(user.guid, db)

        # Трекинг события входа через Google в Amplitude (только если это не новый пользователь)
        if not is_new_user:
            try:
                user_login_event = UserLoginEvent(
                    user_id=str(user.guid),
                    login_method=RegistrationMethod.GOOGLE,
                    remember_me=remember_me
                )
                await amplitude_service.track_event_schema(user_login_event)
                logger.info(f"Google OAuth login tracked in Amplitude for user {user.guid}")
            except Exception as e:
                logger.error(f"Failed to track Google OAuth login in Amplitude: {str(e)}")

        # Создаем ответ с редиректом на dashboard
        frontend_url = "https://interview-copilot.example.com/dashboard?auth_success=true&remember=true" if remember_me else "https://interview-copilot.example.com/dashboard?auth_success=true"
        response = RedirectResponse(url=frontend_url, status_code=302)
        
        # Устанавливаем HTTP-Only cookies с токенами
        response.set_cookie(
            key="access_token",
            value=access_token,
            max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            httponly=True,
            secure=True,
            samesite="lax"
        )
        
        response.set_cookie(
            key="refresh_token", 
            value=refresh_token,
            max_age=REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
            httponly=True,
            secure=True,
            samesite="lax"
        )

        # Если включено "запомнить меня", создаем remember token
        if remember_me:
            remember_token = create_remember_token(user.guid, db)
            response.set_cookie(
                key="remember_token",
                value=remember_token,
                max_age=REMEMBER_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
                httponly=True,
                secure=True,
                samesite="lax"
            )
        
        # Устанавливаем дополнительную cookie с информацией о пользователе
        user_info_cookie = {
            "guid": user.guid,
            "email": user.email,
            "name": user.name,
            "avatar_url": user.avatar_url
        }
        
        response.set_cookie(
            key="user_info",
            value=str(user_info_cookie).replace("'", '"'),
            max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            secure=True,
            samesite="lax"
        )
        
        logger.info(f"Google OAuth with remember={remember_me} successful for user {user.email} (GUID: {user.guid})")
        return response
        
    except Exception as e:
        logger.error(f"Google OAuth callback with remember error: {e}")
        
        # Отправляем детальную информацию об ошибке в Sentry
        capture_interview_error(
            error_type="google_oauth_callback_error",
            session_id=None,
            user_id=None,
            remember_me=remember_me,
            error_message=str(e),
            error_type_class=type(e).__name__,
            request_url=str(request.url) if request else None,
            request_headers=dict(request.headers) if request else None
        )
        
        # Создаем безопасное сообщение для пользователя (без технических деталей)
        user_safe_message = "Ошибка авторизации через Google"
        if "timeout" in str(e).lower():
            user_safe_message = "Превышено время ожидания авторизации"
        elif "connection" in str(e).lower():
            user_safe_message = "Ошибка соединения с сервисом авторизации"
        elif "token" in str(e).lower():
            user_safe_message = "Ошибка получения токена авторизации"
        
        error_url = f"https://interview-copilot.example.com/dashboard?auth_error=true&message={user_safe_message}"
        return RedirectResponse(url=error_url, status_code=302)

async def vk_login(request: Request):
    """Инициация VK OAuth авторизации"""
    vk_auth_url = (
        f"https://oauth.vk.com/authorize?"
        f"client_id={VK_CLIENT_ID}&"
        f"redirect_uri=https://interview-copilot.example.com/api/backend/auth/vk/callback&"
        f"scope=email&"
        f"response_type=code&"
        f"v=5.131"
    )
    
    return RedirectResponse(url=vk_auth_url, status_code=302)

async def vk_callback(request: Request, code: str = Query(...), db: Session = Depends(get_db)):
    """Обработка VK OAuth callback"""
    try:
        # Получаем access_token от VK
        token_url = "https://oauth.vk.com/access_token"
        token_params = {
            "client_id": VK_CLIENT_ID,
            "client_secret": VK_CLIENT_SECRET,
            "redirect_uri": "https://interview-copilot.example.com/api/backend/auth/vk/callback",
            "code": code
        }
        
        token_response = requests.post(token_url, params=token_params)
        token_data = token_response.json()
        
        if "error" in token_data:
            raise HTTPException(status_code=400, detail=f"VK OAuth error: {token_data['error_description']}")
        
        access_token = token_data["access_token"]
        vk_user_id = token_data["user_id"]
        
        # Получаем информацию о пользователе от VK
        user_info_url = "https://api.vk.com/method/users.get"
        user_info_params = {
            "access_token": access_token,
            "user_ids": vk_user_id,
            "fields": "email,photo_200",
            "v": "5.131"
        }
        
        user_info_response = requests.get(user_info_url, params=user_info_params)
        user_info_data = user_info_response.json()
        
        if "error" in user_info_data:
            raise HTTPException(status_code=400, detail=f"VK API error: {user_info_data['error']['error_msg']}")
        
        vk_user = user_info_data["response"][0]
        
        # Извлекаем данные пользователя
        first_name = vk_user.get("first_name", "")
        last_name = vk_user.get("last_name", "")
        name = f"{first_name} {last_name}".strip()
        photo_url = vk_user.get("photo_200")
        
        # Email приходит в токене, если есть разрешение
        email = token_data.get("email")
        if not email:
            raise HTTPException(status_code=400, detail="Email не предоставлен пользователем VK")
        
        provider_id = str(vk_user_id)
        
        # Проверка или создание пользователя
        user = db.query(User).filter(User.email == email).first()
        if not user:
            # Проверяем лимит регистраций для OAuth тоже
            registration_service = RegistrationLimitService(db)
            can_authorize, limit_info = registration_service.check_registration_limit()
            
            user = User(
                email=email, 
                name=name, 
                avatar_url=photo_url, 
                limits=can_authorize,  # True если лимит не превышен, False если превышен
                created_at=datetime.utcnow(), 
                updated_at=datetime.utcnow()
            )
            db.add(user)
            db.commit()
            db.refresh(user)
            
            # Отправляем приветственное письмо для новых пользователей
            try:
                send_welcome_email(user.email, user.name, user.guid)
            except Exception as e:
                logger.warning(f"Failed to send welcome email to {user.email}: {e}")
        else:
            user.name = name
            user.avatar_url = photo_url
            user.updated_at = datetime.utcnow()
            db.commit()

        # Проверка или создание OAuth аккаунта
        oauth_account = db.query(OAuthAccount).filter(
            OAuthAccount.provider_id == provider_id,
            OAuthAccount.provider == "vk"
        ).first()
        if not oauth_account:
            oauth_account = OAuthAccount(
                user_id=user.guid, 
                provider="vk", 
                provider_id=provider_id, 
                created_at=datetime.utcnow()
            )
            db.add(oauth_account)
            db.commit()

        # Проверяем ограничения пользователя
        auth_check = check_user_authorization_restrictions(user)
        if not auth_check["allowed"]:
            if auth_check["error_type"] == "deleted_account":
                # Перенаправляем на страницу восстановления аккаунта
                frontend_url = "https://interview-copilot.example.com/auth-recovery"
                return RedirectResponse(url=frontend_url, status_code=302)
            elif auth_check["error_type"] == "limits_exceeded":
                # Перенаправляем на страницу с сообщением о том, что авторизация недоступна
                frontend_url = "https://interview-copilot.example.com/auth-pending"
                return RedirectResponse(url=frontend_url, status_code=302)

        # Генерация JWT токенов
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        jwt_access_token = create_access_token(data={"sub": str(user.guid)}, expires_delta=access_token_expires)
        
        # Создаем refresh token
        refresh_token = create_refresh_token(user.guid, db)

        # Перенаправляем на dashboard с токенами в URL параметрах
        frontend_url = f"https://interview-copilot.example.com/dashboard?auth_success=true&access_token={jwt_access_token}&refresh_token={refresh_token}&token_type=bearer&expires_in={ACCESS_TOKEN_EXPIRE_MINUTES * 60}"
        
        return RedirectResponse(url=frontend_url, status_code=302)
        
    except Exception as e:
        # В случае ошибки перенаправляем на dashboard с параметром ошибки
        error_url = f"https://interview-copilot.example.com/dashboard?auth_error=true&message={str(e)}"
        return RedirectResponse(url=error_url, status_code=302)

async def register_user_form(
    db: Session = Depends(get_db),
    request: Request = None,
    email: Optional[str] = Form(None),
    password: Optional[str] = Form(None), 
    name: Optional[str] = Form(None)
):
    """Регистрация пользователя через Form Data или Query параметры (универсальный endpoint для совместимости)"""
    
    # Пытаемся получить данные из разных источников
    if not email or not password or not name:
        # Если данных нет в Form, пробуем Query параметры
        query_params = dict(request.query_params)
        email = email or query_params.get('email')
        password = password or query_params.get('password')
        name = name or query_params.get('name')
    
    # Если всё ещё нет данных, пробуем JSON body
    if not email or not password or not name:
        try:
            json_body = await request.json()
            email = email or json_body.get('email')
            password = password or json_body.get('password')
            name = name or json_body.get('name')
        except:
            pass
    
    # Валидация что все данные получены
    if not email or not password or not name:
        raise HTTPException(
            status_code=400, 
            detail="Missing required fields: email, password, name"
        )
    
    logger.info(f"[REGISTER_FORM] Received registration: email={email}, name={name}")
    
    # Проверяем существующего пользователя
    db_user = db.query(User).filter(User.email == email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Проверяем лимит регистраций
    registration_service = RegistrationLimitService(db)
    can_authorize, limit_info = registration_service.check_registration_limit()
    
    # Получаем информацию о запросе для логирования
    ip_address = None
    user_agent = None
    if request:
        ip_address = request.client.host if request.client else None
        user_agent = request.headers.get("user-agent")
    
    # Создаем пользователя ВСЕГДА, но устанавливаем limits в зависимости от лимита
    config = get_registration_limit_config()
    hashed_password = get_password_hash(password)
    new_user = User(
        email=email, 
        password=hashed_password, 
        name=name,
        minutes=config["new_user_minutes"],  # Автоматически 1000 минут
        limits=can_authorize,  # True если лимит не превышен, False если превышен
        profile_tariff='Pro',
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Отправляем приветственное письмо
    try:
        send_welcome_email(new_user.email, new_user.name, new_user.id)
        logger.info(f"Welcome email sent to {new_user.email}")
    except Exception as e:
        logger.error(f"Failed to send welcome email to {new_user.email}: {str(e)}")
        # Не прерываем регистрацию, если письмо не отправилось

    # Отправляем событие в Amplitude
    try:
        user_registered_event = UserRegisteredEvent(
            user_id=str(new_user.id),
            email=new_user.email,
            registration_method=RegistrationMethod.EMAIL,
            name=new_user.name
        )
        await amplitude_service.track_event_schema(user_registered_event)
        logger.info(f"User registration event sent to Amplitude for user {new_user.id}")
    except Exception as e:
        logger.error(f"Failed to send registration event to Amplitude for user {new_user.id}: {str(e)}")

    # Возвращаем разные сообщения в зависимости от статуса limits
    if can_authorize:
        return {"message": "User registered successfully"}
    else:
        return {
            "message": "Уважаемый пользователь, мы рады, что вы решили ознакомиться с нашим сервисом, мы обязательно отправим на указанную вами почту уведомление, когда авторизация будет доступна",
            "limits_exceeded": True
        }

async def register_user(request: UserRegisterRequest, db: Session = Depends(get_db), client_request: Request = None):
    """Регистрация пользователя через JSON (стандартный способ)"""
    
    # Логируем полученные данные для отладки
    logger.info(f"[REGISTER] Received registration request: email={request.email}, name={request.name}")
    
    # Проверяем существующего пользователя
    db_user = db.query(User).filter(User.email == request.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Проверяем лимит регистраций
    registration_service = RegistrationLimitService(db)
    can_authorize, limit_info = registration_service.check_registration_limit()
    
    # Получаем информацию о запросе для логирования
    ip_address = None
    user_agent = None
    if client_request:
        ip_address = client_request.client.host if client_request.client else None
        user_agent = client_request.headers.get("user-agent")
    
    # Создаем пользователя ВСЕГДА, но устанавливаем limits в зависимости от лимита
    config = get_registration_limit_config()
    hashed_password = get_password_hash(request.password)
    new_user = User(
        email=request.email, 
        password=hashed_password, 
        name=request.name,
        minutes=config["new_user_minutes"],  # Автоматически 1000 минут
        limits=can_authorize,  # True если лимит не превышен, False если превышен
        profile_tariff='Pro',
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Создаем токен удаления для email
    delete_token = create_email_delete_token(new_user.guid, db)

    # Отправляем приветственное письмо с токеном удаления
    try:
        email_service = EmailService()
        email_service.send_welcome_email(new_user.email, new_user.name, delete_token)
        logger.info(f"Welcome email sent to {new_user.email}")
    except Exception as e:
        logger.error(f"Failed to send welcome email to {new_user.email}: {str(e)}")
        # Не прерываем регистрацию, если письмо не отправилось

    # Трекинг события регистрации в Amplitude
    try:
        user_registered_event = UserRegisteredEvent(
            user_id=str(new_user.id),
            email=new_user.email,
            registration_method=RegistrationMethod.EMAIL,
            name=new_user.name
        )
        await amplitude_service.track_event_schema(user_registered_event)
        logger.info(f"User registration tracked in Amplitude for user {new_user.id}")
    except Exception as e:
        logger.error(f"Failed to track user registration in Amplitude: {str(e)}")

    # Возвращаем разные сообщения в зависимости от статуса limits
    if can_authorize:
        return {"message": "User registered successfully"}
    else:
        return {
            "message": "Уважаемый пользователь, мы рады, что вы решили ознакомиться с нашим сервисом, мы обязательно отправим на указанную вами почту уведомление, когда авторизация будет доступна",
            "limits_exceeded": True
        }

async def login(request: Request, db: Session = Depends(get_db)):
    content_type = request.headers.get("content-type", "")
    email = None
    password = None

    if "application/json" in content_type:
        try:
            payload = await request.json()
        except Exception as e:
            logger.warning(f"Failed to parse JSON login payload: {e}")
            raise HTTPException(status_code=400, detail="Invalid login payload")

        try:
            login_request = LoginRequest(**payload)
        except ValidationError as e:
            logger.warning(f"Login JSON validation failed: {e}")
            raise HTTPException(status_code=400, detail="Invalid login payload")

        email = login_request.email
        password = login_request.password
        logger.info(f"Login attempt via JSON payload for user: {email}")
    else:
        form = await request.form()
        email = form.get("username") or form.get("email")
        password = form.get("password")
        logger.info(f"Login attempt via form payload for user: {email}")

    if not email or not password:
        logger.warning("Login payload missing email or password")
        raise HTTPException(status_code=400, detail="Email and password are required")

    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(password, user.password):
        logger.warning(f"Invalid credentials for user: {email}")
        raise HTTPException(status_code=400, detail="Incorrect email or password")

    logger.info(f"User found: {user.email}, limits: {user.limits}, deleted_at: {user.deleted_at}")
    
    # Проверяем ограничения пользователя
    auth_check = check_user_authorization_restrictions(user)
    logger.info(f"Auth check result for {user.email}: {auth_check}")
    
    if not auth_check["allowed"]:
        if auth_check["error_type"] == "deleted_account":
            logger.info(f"Rejecting deleted account: {user.email}")
            raise HTTPException(
                status_code=auth_check["status_code"],
                detail=auth_check["message"]
            )
        elif auth_check["error_type"] == "limits_exceeded":
            # Для limits=false возвращаем успешный ответ с уведомлением, но без токенов
            logger.info(f"Returning queue notification for limits=false user: {user.email}")
            response = TokenResponse(
                access_token=None,
                refresh_token=None,
                token_type=None,
                expires_in=None,
                user=None,
                message=auth_check["message"],
                action=auth_check["action"]
            )
            logger.info(f"Queue notification response for {user.email}: {response.dict()}")
            return response
    
    logger.info(f"Proceeding with normal login for user: {user.email}")
    
    # Создаем access token
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(data={"sub": str(user.guid)}, expires_delta=access_token_expires)
    
    # Создаем refresh token
    refresh_token = create_refresh_token(user.guid, db)

    # Трекинг события входа в Amplitude
    try:
        user_login_event = UserLoginEvent(
            user_id=str(user.guid),
            login_method=RegistrationMethod.EMAIL,
            remember_me=False
        )
        await amplitude_service.track_event_schema(user_login_event)
        logger.info(f"User login tracked in Amplitude for user {user.guid}")
    except Exception as e:
        logger.error(f"Failed to track user login in Amplitude: {str(e)}")

    token_response = TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user={"guid": user.guid, "email": user.email, "name": user.name}
    )

    response = JSONResponse(status_code=200, content=token_response.dict())

    response.set_cookie(
        key="access_token",
        value=access_token,
        max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        httponly=True,
        secure=True,
        samesite="lax"
    )

    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        max_age=REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        httponly=True,
        secure=True,
        samesite="lax"
    )

    return response

async def login_with_remember(request: LoginRequest, db: Session = Depends(get_db)):
    """Расширенный логин с поддержкой remember me"""
    user = db.query(User).filter(User.email == request.email).first()
    if not user or not verify_password(request.password, user.password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")
    
    # Проверяем ограничения пользователя
    auth_check = check_user_authorization_restrictions(user)
    if not auth_check["allowed"]:
        if auth_check["error_type"] == "deleted_account":
            raise HTTPException(
                status_code=auth_check["status_code"],
                detail=auth_check["message"]
            )
        elif auth_check["error_type"] == "limits_exceeded":
            # Для limits=false возвращаем успешный ответ с уведомлением, но без токенов
            return LoginWithRememberResponse(
                access_token=None,
                refresh_token=None,
                token_type=None,
                expires_in=None,
                user=None,
                remember_token=None,
                message=auth_check["message"],
                action=auth_check["action"]
            )
    
    # Создаем access token
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(data={"sub": str(user.guid)}, expires_delta=access_token_expires)
    
    # Создаем refresh token
    refresh_token = create_refresh_token(user.guid, db)

    # Трекинг события входа в Amplitude
    try:
        user_login_event = UserLoginEvent(
            user_id=str(user.guid),
            login_method=RegistrationMethod.EMAIL,
            remember_me=request.remember_me
        )
        await amplitude_service.track_event_schema(user_login_event)
        logger.info(f"User login with remember tracked in Amplitude for user {user.guid}")
    except Exception as e:
        logger.error(f"Failed to track user login in Amplitude: {str(e)}")
    
    response_data = TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user={"guid": user.guid, "email": user.email, "name": user.name}
    )
    
    # Если включено "запомнить меня", создаем remember token
    remember_token = None
    if request.remember_me:
        remember_token = create_remember_token(user.guid, db)
    
    # Возвращаем токены в правильном формате
    return LoginWithRememberResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user={"guid": user.guid, "email": user.email, "name": user.name},
        remember_token=remember_token
    )

async def update_profile(data: dict, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    user = db.query(User).filter(User.guid == current_user.guid).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    for key, value in data.items():
        if hasattr(user, key):
            setattr(user, key, value)
    db.commit()
    return {"message": "Profile updated", "user": {k: v for k, v in user.__dict__.items() if not k.startswith('_')}}

async def delete_profile(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    user = db.query(User).filter(User.guid == current_user.guid).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(user)
    db.commit()
    return {"message": "Profile deleted"}

async def logout(request: Request, db: Session = Depends(get_db)):
    """Выход с отзывом всех токенов пользователя и очисткой cookies"""
    # Пытаемся получить пользователя из cookies или заголовков
    user = await get_current_user_from_cookies(request, db)
    
    if not user:
        # Если не нашли в cookies, пытаемся из Authorization заголовка
        try:
            authorization = request.headers.get("Authorization")
            if authorization and authorization.startswith("Bearer "):
                token = authorization.split(" ")[1]
                payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
                user_id_str = payload.get("sub")
                if user_id_str:
                    user = db.query(User).filter(User.id == user_id_str).first()
        except:
            pass
    
    if user:
        # Сохраняем время входа для вычисления продолжительности сессии
        login_time = user.created_at  # Простое приближение, можно улучшить
        session_duration = (datetime.utcnow() - login_time).total_seconds() / 60  # в минутах
        
        revoke_user_tokens(user.guid, db)
        logger.info(f"User {user.email} logged out successfully")
        
        # Трекинг события выхода в Amplitude
        try:
            user_logout_event = UserLogoutEvent(
                user_id=str(user.guid),
                session_duration_minutes=session_duration
            )
            await amplitude_service.track_event_schema(user_logout_event)
            logger.info(f"User logout tracked in Amplitude for user {user.guid}")
        except Exception as e:
            logger.error(f"Failed to track user logout in Amplitude: {str(e)}")
    
    # Создаем ответ и очищаем все auth cookies
    response = JSONResponse(content={"message": "Logged out successfully"})
    
    # Удаляем все auth cookies
    response.delete_cookie(key="access_token", path="/")
    response.delete_cookie(key="refresh_token", path="/")
    response.delete_cookie(key="remember_token", path="/")
    response.delete_cookie(key="user_info", path="/")
    
    return response

async def change_password(
    request: Request,
    db: Session = Depends(get_db), 
    current_user: dict = Depends(get_current_user),
    old_password: Optional[str] = Form(None),
    new_password: Optional[str] = Form(None)
):
    """
    Смена пароля пользователя
    Поддерживает Form data, Query params и JSON body
    """
    # Универсальное извлечение параметров
    if not old_password or not new_password:
        # Пробуем query params
        old_password = old_password or request.query_params.get("old_password")
        new_password = new_password or request.query_params.get("new_password")
        
        # Пробуем JSON body
        if not old_password or not new_password:
            try:
                body = await request.json()
                old_password = old_password or body.get("old_password")
                new_password = new_password or body.get("new_password")
                logger.info(f"[CHANGE_PASSWORD] Extracted from JSON: old_password={'***' if old_password else None}, new_password={'***' if new_password else None}")
            except Exception as e:
                logger.warning(f"[CHANGE_PASSWORD] Failed to parse JSON body: {e}")
        
        # Пробуем form data
        if not old_password or not new_password:
            try:
                form_data = await request.form()
                old_password = old_password or form_data.get("old_password")
                new_password = new_password or form_data.get("new_password")
                logger.info(f"[CHANGE_PASSWORD] Extracted from form: old_password={'***' if old_password else None}, new_password={'***' if new_password else None}")
            except Exception as e:
                logger.warning(f"[CHANGE_PASSWORD] Failed to parse form data: {e}")
    
    # Валидация наличия параметров
    if not old_password or not new_password:
        logger.error(f"[CHANGE_PASSWORD] Missing parameters: old_password={bool(old_password)}, new_password={bool(new_password)}")
        raise HTTPException(
            status_code=400, 
            detail="Отсутствуют обязательные параметры: old_password, new_password"
        )
    
    user = db.query(User).filter(User.guid == current_user.guid).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Проверяем старый пароль
    if not user.password or not verify_password(old_password, user.password):
        raise HTTPException(status_code=400, detail="Неверный старый пароль")
    
    # Валидация нового пароля
    if len(new_password) < 8:
        raise HTTPException(status_code=400, detail="Новый пароль должен содержать минимум 8 символов")
    
    # Обновляем пароль
    user.password = get_password_hash(new_password)
    user.updated_at = datetime.utcnow()
    db.commit()

    # Отправка email-уведомления о смене пароля
    try:
        send_password_changed_email(user.email, user.name)
        logger.info(f"Password change email sent to {user.email}")
    except Exception as e:
        logger.error(f"Failed to send password change email to {user.email}: {str(e)}")
        # Не прерываем процесс смены пароля, если письмо не отправилось
    
    # Трекинг события смены пароля в Amplitude
    try:
        password_changed_event = PasswordChangedEvent(
            user_id=str(user.guid)
        )
        await amplitude_service.track_event_schema(password_changed_event)
        logger.info(f"Password change tracked in Amplitude for user {user.guid}")
    except Exception as e:
        logger.error(f"Failed to track password change in Amplitude: {str(e)}")
    
    return {
        "success": True,
        "message": "Пароль успешно изменен"
    }

async def link_email(request: LinkEmailRequest, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    """
    Привязка нового email к аккаунту
    """
    user = db.query(User).filter(User.guid == current_user.guid).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Проверяем пароль
    if not user.password or not verify_password(request.password, user.password):
        raise HTTPException(status_code=400, detail="Неверный пароль")
    
    # Проверяем что email не занят
    existing_user = db.query(User).filter(User.email == request.new_email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email уже используется")
    
    # Обновляем email
    user.email = request.new_email
    user.updated_at = datetime.utcnow()
    db.commit()
    
    # Отправка email-уведомления о смене email
    send_welcome_email(user.email, user.name, user.guid)

    return {
        "success": True,
        "message": "Email успешно привязан"
    }

async def refresh_access_token(
    http_request: Request,
    request: RefreshTokenRequest = Body(None),
    db: Session = Depends(get_db)
):
    """Обновляет access token используя refresh token из body или cookies"""
    
    # Получаем refresh token либо из body, либо из cookies
    refresh_token = None
    if request and request.refresh_token:
        refresh_token = request.refresh_token
        logger.info("Using refresh token from request body")
    else:
        # Если не передан в body, пробуем получить из cookies
        refresh_token = http_request.cookies.get("refresh_token")
        if refresh_token:
            logger.info("Using refresh token from cookies")
    
    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No refresh token provided in body or cookies",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    user = verify_refresh_token(refresh_token, db)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Проверяем ограничения пользователя
    auth_check = check_user_authorization_restrictions(user)
    if not auth_check["allowed"]:
        if auth_check["error_type"] == "deleted_account":
            raise HTTPException(
                status_code=auth_check["status_code"],
                detail=auth_check["message"]
            )
        elif auth_check["error_type"] == "limits_exceeded":
            # Для limits=false возвращаем уведомление, но без токенов
            return TokenResponse(
                access_token=None,
                refresh_token=None,
                token_type=None,
                expires_in=None,
                user=None,
                message=auth_check["message"],
                action=auth_check["action"]
            )
    
    # Создаем новый access token
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(data={"sub": str(user.guid)}, expires_delta=access_token_expires)
    
    # Создаем новый refresh token (ротация токенов для безопасности)
    old_token_hash = generate_token_hash(refresh_token)
    db.query(RefreshToken).filter(RefreshToken.token_hash == old_token_hash).update({"is_revoked": True})
    new_refresh_token = create_refresh_token(user.guid, db)
    
    return TokenResponse(
        access_token=access_token,
        refresh_token=new_refresh_token,
        token_type="bearer",
        expires_in=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user={"guid": user.guid, "email": user.email, "name": user.name}
    )

async def auto_login_with_remember(remember_token: str = Query(...), db: Session = Depends(get_db)):
    """Автоматический вход через remember token"""
    user = verify_remember_token(remember_token, db)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired remember token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Проверяем ограничения пользователя
    auth_check = check_user_authorization_restrictions(user)
    if not auth_check["allowed"]:
        if auth_check["error_type"] == "deleted_account":
            raise HTTPException(
                status_code=auth_check["status_code"],
                detail=auth_check["message"]
            )
        elif auth_check["error_type"] == "limits_exceeded":
            # Для limits=false возвращаем уведомление, но без токенов
            return LoginWithRememberResponse(
                access_token=None,
                refresh_token=None,
                remember_token=None,
                token_type=None,
                expires_in=None,
                user=None,
                message=auth_check["message"],
                action=auth_check["action"]
            )
    
    # Создаем новые токены
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(data={"sub": str(user.guid)}, expires_delta=access_token_expires)
    refresh_token = create_refresh_token(user.guid, db)
    
    # Создаем новый remember token (ротация)
    old_token_hash = generate_token_hash(remember_token)
    db.query(RememberToken).filter(RememberToken.token_hash == old_token_hash).update({"is_revoked": True})
    new_remember_token = create_remember_token(user.guid, db)
    
    return LoginWithRememberResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        remember_token=new_remember_token,
        token_type="bearer",
        expires_in=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user={"guid": user.guid, "email": user.email, "name": user.name}
    )

def get_user_from_token(token: str, db: Session) -> Optional[User]:
    """Получение пользователя по токену для WebSocket."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            return None

        user = db.query(User).filter(User.id == user_id).first()
        if user:
            # Проверяем ограничения пользователя
            auth_check = check_user_authorization_restrictions(user)
            if auth_check["allowed"]:
                return user
        return None

    except (JWTError, ValueError):
        return None

def create_password_reset_token(user_guid: str, db: Session, ip_address: str = None, user_agent: str = None) -> str:
    """Создание токена для сброса пароля"""
    # Генерируем уникальный токен
    token = secrets.token_urlsafe(32)
    token_hash = generate_token_hash(token)
    
    # Устанавливаем время истечения (1 час)
    expires_at = datetime.utcnow() + timedelta(hours=1)
    
    # Удаляем все старые неиспользованные токены для этого пользователя
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_guid == user_guid,
        PasswordResetToken.is_used == False
    ).update({"is_used": True})
    
    # Создаем новый токен
    reset_token = PasswordResetToken(
        user_guid=user_guid,
        token_hash=token_hash,
        expires_at=expires_at,
        created_at=datetime.utcnow(),
        ip_address=ip_address,
        user_agent=user_agent
    )
    
    db.add(reset_token)
    db.commit()
    
    return token

def verify_password_reset_token(token: str, db: Session) -> Optional[User]:
    """Проверка токена сброса пароля"""
    token_hash = generate_token_hash(token)
    
    reset_token = db.query(PasswordResetToken).filter(
        PasswordResetToken.token_hash == token_hash,
        PasswordResetToken.is_used == False,
        PasswordResetToken.expires_at > datetime.utcnow()
    ).first()
    
    if not reset_token:
        return None
    
    # Получаем пользователя
    user = db.query(User).filter(User.id == reset_token.user_id).first()
    return user

def use_password_reset_token(token: str, db: Session) -> bool:
    """Помечает токен как использованный"""
    token_hash = generate_token_hash(token)
    
    result = db.query(PasswordResetToken).filter(
        PasswordResetToken.token_hash == token_hash,
        PasswordResetToken.is_used == False,
        PasswordResetToken.expires_at > datetime.utcnow()
    ).update({"is_used": True})
    
    db.commit()
    return result > 0

async def forgot_password(request: ForgotPasswordRequest, db: Session = Depends(get_db)) -> ForgotPasswordResponse:
    """Запрос на восстановление пароля"""
    user = db.query(User).filter(User.email == request.email).first()
    
    if not user:
        # Не сообщаем о том, что пользователь не найден (безопасность)
        return ForgotPasswordResponse(
            success=True,
            message="Если указанный email зарегистрирован в системе, на него будет отправлено письмо с инструкциями по восстановлению пароля."
        )
    
    # Создаем токен для сброса пароля
    reset_token = create_password_reset_token(user.guid, db)
    
    # Отправляем email
    email_service = EmailService()
    email_result = email_service.send_password_reset_email(
        user_email=user.email,
        user_name=user.name,
        reset_token=reset_token
    )
    
    if email_result.success:
        logger.info(f"Password reset email sent to {user.email}")
    else:
        logger.error(f"Failed to send password reset email to {user.email}: {email_result.response_data}")
    
    return ForgotPasswordResponse(
        success=True,
        message="Если указанный email зарегистрирован в системе, на него будет отправлено письмо с инструкциями по восстановлению пароля."
    )

async def reset_password(request: ResetPasswordRequest, db: Session = Depends(get_db)) -> ResetPasswordResponse:
    """Сброс пароля по токену"""
    user = verify_password_reset_token(request.token, db)
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Недействительный или истекший токен восстановления пароля"
        )
    
    # Проверяем сложность пароля
    if len(request.new_password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Пароль должен содержать минимум 8 символов"
        )
    
    # Обновляем пароль
    user.password = get_password_hash(request.new_password)
    user.updated_at = datetime.utcnow()
    
    # Помечаем токен как использованный
    use_password_reset_token(request.token, db)
    
    # Отзываем все refresh и remember токены пользователя
    db.query(RefreshToken).filter(RefreshToken.user_guid == user.guid).update({"is_revoked": True})
    db.query(RememberToken).filter(RememberToken.user_guid == user.guid).update({"is_revoked": True})
    
    db.commit()
    
    # Отправляем уведомление об изменении пароля
    send_password_changed_email(user.email, user.name)
    
    logger.info(f"Password reset successful for user {user.email}")
    
    return ResetPasswordResponse(
        success=True,
        message="Пароль успешно изменен. Теперь вы можете войти в систему с новым паролем."
    )

async def delete_account(request: DeleteAccountRequest, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)) -> DeleteAccountResponse:
    """Мягкое удаление аккаунта с возможностью восстановления"""
    user = db.query(User).filter(User.guid == current_user.guid).first()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Пользователь не найден"
        )
    
    # Проверяем пароль (только для пользователей с паролем, не OAuth)
    if user.password and not verify_password(request.password, user.password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неверный пароль"
        )
    
    # Устанавливаем время мягкого удаления
    now = datetime.utcnow()
    recovery_expires_at = now + timedelta(days=180)  # 6 месяцев
    
    # Генерируем уникальный токен для восстановления
    recovery_token = secrets.token_urlsafe(32)
    
    user.deleted_at = now
    user.delete_reason = request.reason
    user.recovery_token = recovery_token
    user.recovery_expires_at = recovery_expires_at
    user.updated_at = now
    
    # Отзываем все токены пользователя
    revoke_user_tokens(user.guid, db)
    
    db.commit()
    
    # Отправляем прощальное письмо
    email_service = EmailService()
    recovery_expires_formatted = recovery_expires_at.strftime("%d.%m.%Y в %H:%M")
    
    email_result = email_service.send_account_deleted_email(
        user_email=user.email,
        user_name=user.name,
        recovery_token=recovery_token,
        recovery_expires_at=recovery_expires_formatted
    )
    
    if email_result.success:
        logger.info(f"Account deletion email sent to {user.email}")
    else:
        logger.error(f"Failed to send account deletion email to {user.email}: {email_result.message}")
    
    logger.info(f"Account soft deleted for user {user.email}, recovery expires at {recovery_expires_at}")
    
    return DeleteAccountResponse(
        success=True,
        message="Аккаунт успешно удален. Письмо с инструкциями по восстановлению отправлено на ваш email.",
        recovery_expires_at=recovery_expires_at
    )

async def recover_account(request: RecoverAccountRequest, db: Session = Depends(get_db)) -> RecoverAccountResponse:
    """Восстановление удаленного аккаунта"""
    # Ищем пользователя по recovery_token
    user = db.query(User).filter(User.recovery_token == request.token).first()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Токен восстановления недействителен или не найден"
        )
    
    # Проверяем, что аккаунт был удален
    if not user.deleted_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Аккаунт не был удален"
        )
    
    # Проверяем, что срок восстановления не истек
    if user.recovery_expires_at and datetime.utcnow() > user.recovery_expires_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Срок восстановления аккаунта истек"
        )
    
    # Проверяем пароль
    if not user.password or not verify_password(request.password, user.password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неверный пароль"
        )
    
    # Восстанавливаем аккаунт
    user.deleted_at = None
    user.delete_reason = None
    user.recovery_token = None  # Удаляем использованный токен
    user.recovery_expires_at = None
    user.updated_at = datetime.utcnow()
    
    db.commit()
    
    logger.info(f"Account recovered for user {user.email}")
    
    return RecoverAccountResponse(
        success=True,
        message="Аккаунт успешно восстановлен. Добро пожаловать обратно!"
    )

def create_email_delete_token(user_guid: str, db: Session) -> str:
    """Создает токен для удаления аккаунта из email"""
    # Генерируем случайный токен
    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    
    # Создаем запись в БД
    delete_token = EmailDeleteToken(
        user_guid=user_guid,
        token_hash=token_hash,
        expires_at=datetime.utcnow() + timedelta(days=7),  # Токен действителен 7 дней
        created_at=datetime.utcnow()
    )
    
    db.add(delete_token)
    db.commit()
    
    return token

async def delete_account_from_email(token: str, db: Session = Depends(get_db)):
    """Удаление аккаунта по токену из email"""
    # Хешируем токен
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    
    # Находим токен в базе данных
    delete_token = db.query(EmailDeleteToken).filter(
        EmailDeleteToken.token_hash == token_hash,
        EmailDeleteToken.is_used == False,
        EmailDeleteToken.expires_at > datetime.utcnow()
    ).first()
    
    if not delete_token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired token"
        )
    
    # Находим пользователя
    user = db.query(User).filter(User.id == delete_token.user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Помечаем токен как использованный
    delete_token.is_used = True
    
    # Удаляем аккаунт (мягкое удаление)
    user.deleted_at = datetime.utcnow()
    user.delete_reason = "Deleted from welcome email"
    user.recovery_expires_at = datetime.utcnow() + timedelta(days=180)  # 6 месяцев
    
    # Отзываем все токены пользователя
    db.query(RefreshToken).filter(RefreshToken.user_guid == user.guid).update({"is_revoked": True})
    db.query(RememberToken).filter(RememberToken.user_guid == user.guid).update({"is_revoked": True})
    
    db.commit()
    
    return {"message": "Account deleted successfully"}

async def oauth_callback_for_nextauth(request: OAuthCallbackRequest, db: Session = Depends(get_db)) -> OAuthCallbackResponse:
    """
    OAuth callback для интеграции с NextAuth.js
    Создает/авторизует пользователя и возвращает JWT токены
    """
    try:
        logger.info(f"NextAuth OAuth callback: {request.provider} login for {request.email}")
        
        # Проверяем провайдера
        if request.provider not in ['google', 'vk']:
            raise HTTPException(status_code=400, detail=f"Unsupported OAuth provider: {request.provider}")
        
        # Проверяем обязательные поля
        if not request.email:
            raise HTTPException(status_code=400, detail="Email is required")
        
        # Ищем существующего пользователя по email
        user = db.query(User).filter(User.email == request.email).first()
        
        if not user:
            # Создаем нового пользователя
            user = User(
                email=request.email,
                name=request.name or request.email.split('@')[0],
                avatar_url=None,  # можно добавить позже
                profile_tariff='Pro',
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            db.add(user)
            db.commit()
            db.refresh(user)
            
            # Отправляем приветственное письмо
            try:
                send_welcome_email(user.email, user.name, user.guid)
            except Exception as e:
                logger.warning(f"Failed to send welcome email to {user.email}: {e}")
                
            logger.info(f"Created new user via NextAuth OAuth: {user.email} (ID: {user.id})")
        else:
            # Обновляем существующего пользователя
            if request.name:
                user.name = request.name
            user.updated_at = datetime.utcnow()
            db.commit()
            
            logger.info(f"Updated existing user via NextAuth OAuth: {user.email} (ID: {user.id})")
        
        # Проверяем, что аккаунт не был удален
        if user.deleted_at is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Аккаунт был удален"
            )
        
        # Создаем/обновляем OAuth аккаунт
        if request.provider == 'google' and request.google_id:
            oauth_account = db.query(OAuthAccount).filter(
                OAuthAccount.provider == 'google',
                OAuthAccount.provider_id == request.google_id
            ).first()
            
            if not oauth_account:
                oauth_account = OAuthAccount(
                    user_id=user.guid,
                    provider='google',
                    provider_id=request.google_id,
                    created_at=datetime.utcnow()
                )
                db.add(oauth_account)
                db.commit()
        
        # Генерируем JWT токены для NextAuth
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": str(user.guid)}, 
            expires_delta=access_token_expires
        )
        
        # Создаем refresh token
        refresh_token = create_refresh_token(user.guid, db)
        
        logger.info(f"NextAuth OAuth successful for user {user.email} (GUID: {user.guid})")
        
        return OAuthCallbackResponse(
            success=True,
            access_token=access_token,
            refresh_token=refresh_token,
            user_id=user.guid,
            message="OAuth authentication successful"
        )
        
    except HTTPException:
        # Перебрасываем HTTP исключения как есть
        raise
    except Exception as e:
        logger.error(f"NextAuth OAuth callback error: {e}")
        
        # Отправляем ошибку в Sentry
        capture_interview_error(
            error_type="nextauth_oauth_callback_error",
            session_id=None,
            user_id=None,
            error_message=str(e),
            error_type_class=type(e).__name__,
            provider=request.provider,
            email=request.email
        )
        
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="OAuth authentication failed"
        )

async def verify_token_for_nextauth(request: VerifyTokenRequest, db: Session = Depends(get_db)) -> VerifyTokenResponse:
    """
    Endpoint для проверки JWT токенов от NextAuth.js
    Используется как credentials provider в NextAuth конфигурации
    """
    try:
        logger.info(f"NextAuth token verification requested")
        
        # Декодируем и проверяем JWT токен
        try:
            payload = jwt.decode(request.token, SECRET_KEY, algorithms=[ALGORITHM])
            user_id = payload.get("sub")
            
            if user_id is None:
                raise HTTPException(status_code=401, detail="Invalid token: missing user ID")
                
        except JWTError as e:
            logger.warning(f"Invalid JWT token in NextAuth verification: {e}")
            return VerifyTokenResponse(
                valid=False,
                message="Invalid or expired token"
            )
        
        # Получаем пользователя из БД
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            logger.warning(f"User not found for token verification: {user_id}")
            return VerifyTokenResponse(
                valid=False,
                message="User not found"
            )
        
        # Проверяем, что аккаунт не удален
        if user.deleted_at is not None:
            return VerifyTokenResponse(
                valid=False,
                message="Account was deleted"
            )
        
        logger.info(f"NextAuth token verification successful for user {user.email} (GUID: {user.guid})")
        
        return VerifyTokenResponse(
            valid=True,
            user_id=user.guid,
            email=user.email,
            name=user.name,
            message="Token is valid"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"NextAuth token verification error: {e}")
        
        # Отправляем ошибку в Sentry
        capture_interview_error(
            error_type="nextauth_token_verification_error",
            session_id=None,
            user_id=None,
            error_message=str(e),
            error_type_class=type(e).__name__
        )
        
        return VerifyTokenResponse(
            valid=False,
            message="Token verification failed"
        )

def verify_admin_api_key(request: Request) -> bool:
    """
    Проверка административного API ключа из заголовка X-Admin-API-Key
    Используется для защиты административных endpoints
    """
    try:
        api_key = request.headers.get("X-Admin-API-Key")
        
        if not api_key:
            logger.warning("Missing X-Admin-API-Key header in admin request")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing administrative API key"
            )
        
        if not ADMIN_API_KEY:
            logger.error("ADMIN_API_KEY not configured in environment")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Administrative API key not configured"
            )
        
        if api_key != ADMIN_API_KEY:
            logger.warning(f"Invalid admin API key attempt from {request.client.host if request.client else 'unknown'}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid administrative API key"
            )
        
        logger.info(f"Admin API key verified for request from {request.client.host if request.client else 'unknown'}")
        return True
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error verifying admin API key: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error verifying administrative access"
        )


# ===== ENDPOINTS ДЛЯ ЛИМИТОВ РЕГИСТРАЦИИ =====

async def get_registration_limit_info(db: Session = Depends(get_db)):
    """
    Получение информации о текущих лимитах регистрации
    Публичный endpoint для отображения пользователям
    """
    try:
        registration_service = RegistrationLimitService(db)
        can_register, limit_info = registration_service.check_registration_limit()
        
        return limit_info
        
    except Exception as e:
        logger.error(f"Ошибка при получении информации о лимитах: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ошибка при получении информации о лимитах регистрации"
        )


async def get_registration_stats(request: Request, db: Session = Depends(get_db)):
    """
    Получение статистики регистраций для админки
    Требует административный API ключ
    """
    # Проверяем административные права
    verify_admin_api_key(request)
    
    try:
        registration_service = RegistrationLimitService(db)
        stats = registration_service.get_registration_stats()
        
        return {
            "success": True,
            "data": stats
        }
        
    except Exception as e:
        logger.error(f"Ошибка при получении статистики регистраций: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ошибка при получении статистики регистраций"
        )


async def cleanup_registration_records(
    request: Request, 
    db: Session = Depends(get_db),
    days: int = Query(365, description="Количество дней для хранения записей")
):
    """
    Очистка старых записей регистраций
    Requires administrative API key
    """
    # Проверяем административные права
    verify_admin_api_key(request)
    
    try:
        registration_service = RegistrationLimitService(db)
        deleted_count = registration_service.cleanup_old_records(days)
        
        return {
            "success": True,
            "deleted_records": deleted_count,
            "retention_days": days
        }
        
    except Exception as e:
        logger.error(f"Ошибка при очистке записей регистраций: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ошибка при очистке записей регистраций"
        )


async def get_current_user_hybrid(request: Request, db: Session = Depends(get_db)):
    """
    Гибридная аутентификация: поддерживает как Authorization header, так и cookies.
    Сначала пробует Authorization header, затем fallback на cookies.
    """
    # Сначала пробуем Authorization header
    authorization = request.headers.get("Authorization")
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ")[1]
        try:
            logger.info(f"[AUTH] Attempting to validate Authorization header token: {token[:20]}...")
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            user_guid: Optional[str] = payload.get("sub")
            if user_guid:
                user_guid = user_guid.strip()
                logger.info(f"[AUTH] Authorization header token validated for user_guid: {user_guid}")

                # Получаем iat (issued at) из токена
                iat = payload.get("iat")
                if iat:
                    token_issued_at = datetime.utcfromtimestamp(iat)
                    logger.info(f"[AUTH] Token issued at: {token_issued_at}")

                    user = db.query(User).filter(User.guid == user_guid).first()
                    if user:
                        logger.info(f"[AUTH] User found: {user.email}, user_guid: {user.guid}")

                        # Проверяем ограничения пользователя
                        auth_check = check_user_authorization_restrictions(user)
                        if auth_check["allowed"]:
                            # Проверяем, что токен был выдан после последнего logout
                            if user.logged_out_at is None or token_issued_at >= user.logged_out_at:
                                logger.info(f"[AUTH] Successfully authenticated user via Authorization header: {user.email}")
                                return user
        except JWTError as e:
            logger.warning(f"[AUTH] Invalid Authorization header token: {e}")
        except Exception as e:
            logger.warning(f"[AUTH] Error validating Authorization header token: {e}")
    
    # Fallback на cookie аутентификацию
    logger.info("[AUTH] Authorization header not found or invalid, trying cookies...")
    
    # Пробуем authToken из cookies (используется фронтендом)
    auth_token = request.cookies.get("authToken")
    if auth_token:
        try:
            logger.info(f"[AUTH] Attempting to validate authToken cookie: {auth_token[:20]}...")
            payload = jwt.decode(auth_token, SECRET_KEY, algorithms=[ALGORITHM])
            user_guid: Optional[str] = payload.get("sub")
            if user_guid:
                user_guid = user_guid.strip()
                logger.info(f"[AUTH] authToken cookie validated for user_guid: {user_guid}")

                # Получаем iat (issued at) из токена
                iat = payload.get("iat")
                if iat:
                    token_issued_at = datetime.utcfromtimestamp(iat)
                    logger.info(f"[AUTH] Token issued at: {token_issued_at}")

                    user = db.query(User).filter(User.guid == user_guid).first()
                    if user:
                        logger.info(f"[AUTH] User found: {user.email}, user_guid: {user.guid}")

                        # Проверяем ограничения пользователя
                        auth_check = check_user_authorization_restrictions(user)
                        if auth_check["allowed"]:
                            # Проверяем, что токен был выдан после последнего logout
                            if user.logged_out_at is None or token_issued_at >= user.logged_out_at:
                                logger.info(f"[AUTH] Successfully authenticated user via authToken cookie: {user.email}")
                                return user
        except JWTError as e:
            logger.warning(f"[AUTH] Invalid authToken cookie: {e}")
        except Exception as e:
            logger.warning(f"[AUTH] Error validating authToken cookie: {e}")
    
    # Если authToken не работает, используем существующую логику cookies
    user = await get_current_user_from_cookies(request, db)
    if user:
        logger.info(f"[AUTH] Successfully authenticated user via cookies: {user.email}")
        return user
    
    # Если ничего не работает, возвращаем 401
    logger.warning("[AUTH] No valid authentication found (Authorization header or cookies)")
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )


# =============================================================================
# CSRF (Cross-Site Request Forgery) Protection Endpoints
# =============================================================================

from app.csrf_manager import get_csrf_manager, CSRFRateLimitExceeded, CSRFError
from app.schemas import CSRFTokenResponse, AnonymousCSRFTokenResponse, CSRFErrorResponse


def get_client_ip(request: Request) -> Optional[str]:
    """Извлечение IP адреса клиента с учетом прокси"""
    # Проверяем заголовки прокси
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        # Берем первый IP из цепочки прокси
        return forwarded_for.split(",")[0].strip()
    
    real_ip = request.headers.get("x-real-ip")
    if real_ip:
        return real_ip.strip()
    
    # Fallback на прямое подключение
    if hasattr(request.client, 'host'):
        return request.client.host
    
    return None


async def get_csrf_token(
    request: Request, 
    current_user: User = Depends(get_current_user_hybrid)
) -> CSRFTokenResponse:
    """
    Генерация CSRF токена для авторизованного пользователя
    
    Этот endpoint генерирует CSRF токен, привязанный к GUID пользователя.
    Токен должен быть включен в заголовок X-CSRF-Token для всех мутирующих запросов.
    """
    try:
        csrf_manager = get_csrf_manager()
        client_ip = get_client_ip(request)
        
        # Генерируем токен для пользователя
        csrf_token = csrf_manager.generate_user_token(
            user_guid=current_user.guid,
            ip_address=client_ip
        )
        
        logger.info(f"[CSRF] Generated user token for {current_user.email} ({current_user.guid})")
        
        return CSRFTokenResponse(
            csrf_token=csrf_token.token,
            expires_at=csrf_token.expires_at,
            expires_in=csrf_token.expires_at - csrf_token.created_at,
            user_guid=current_user.guid
        )
        
    except ImportError as e:
        logger.error(f"[CSRF] Import error: {e}")
        raise HTTPException(
            status_code=503,
            detail="CSRF service temporarily unavailable (import error)"
        )
        
    except CSRFRateLimitExceeded as e:
        logger.warning(f"[CSRF] Rate limit exceeded for user {current_user.guid}: {e}")
        raise HTTPException(
            status_code=429,
            detail=f"CSRF rate limit exceeded: {e.message}"
        )
    except CSRFError as e:
        logger.error(f"[CSRF] Error generating token for user {current_user.guid}: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"CSRF error: {e.message}"
        )
    except Exception as e:
        logger.error(f"[CSRF] Unexpected error generating token: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Internal CSRF token generation error: {str(e)}"
        )


async def get_anonymous_csrf_token(request: Request) -> JSONResponse:
    """
    Генерация CSRF токена для анонимного пользователя
    
    Этот endpoint используется для защиты операций логина и регистрации.
    Создает анонимную сессию с HttpOnly cookie и возвращает токен.
    """
    try:
        csrf_manager = get_csrf_manager()
        client_ip = get_client_ip(request)
        
        # Проверяем, есть ли уже анонимная сессия в cookies
        existing_session_id = request.cookies.get("anon_session")
        
        # Генерируем токен для анонимного пользователя
        csrf_token, session_id = csrf_manager.generate_anonymous_token(
            session_id=existing_session_id,
            ip_address=client_ip
        )
        
        logger.info(f"[CSRF] Generated anonymous token for session {session_id}, IP: {client_ip}")
        
        # Создаем ответ с токеном
        response_data = AnonymousCSRFTokenResponse(
            csrf_token=csrf_token.token,
            expires_at=csrf_token.expires_at,
            expires_in=csrf_token.expires_at - csrf_token.created_at,
            session_id=session_id
        )
        
        response = JSONResponse(content=response_data.dict())
        
        # Устанавливаем HttpOnly cookie с session_id, если его еще нет
        if not existing_session_id:
            response.set_cookie(
                key="anon_session",
                value=session_id,
                max_age=csrf_token.expires_at - csrf_token.created_at,
                httponly=True,
                secure=True,  # HTTPS only в продакшене
                samesite="lax"  # Защита от CSRF атак
            )
        
        return response
        
    except ImportError as e:
        logger.error(f"[CSRF] Import error in anonymous token generation: {e}")
        return JSONResponse(
            status_code=503,
            content={
                "error": "CSRF_SERVICE_UNAVAILABLE",
                "message": "CSRF сервис временно недоступен",
                "code": 503
            }
        )
        
    except CSRFRateLimitExceeded as e:
        logger.warning(f"[CSRF] Rate limit exceeded for anonymous request from {client_ip}: {e}")
        raise HTTPException(
            status_code=429,
            detail=f"CSRF rate limit exceeded: {e.message}"
        )
    except CSRFError as e:
        logger.error(f"[CSRF] Error generating anonymous token: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"CSRF error: {e.message}"
        )
    except Exception as e:
        logger.error(f"[CSRF] Unexpected error generating anonymous token: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Internal CSRF token generation error: {str(e)}"
        )


async def get_current_token(request: Request, db: Session = Depends(get_db)):
    """Получить текущий access token из cookies"""
    try:
        # Получаем токен из cookies
        access_token = request.cookies.get("access_token")
        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="No access token found in cookies"
            )
        
        # Проверяем валидность токена
        try:
            payload = jwt.decode(access_token, SECRET_KEY, algorithms=[ALGORITHM])
            user_guid: str = payload.get("sub")
            if user_guid is None:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid token"
                )
        except JWTError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired token"
            )
        
        # Проверяем, что пользователь существует
        user = db.query(User).filter(User.guid == user_guid).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found"
            )
        
        # Проверяем ограничения пользователя
        auth_check = check_user_authorization_restrictions(user)
        if not auth_check["allowed"]:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=auth_check["message"]
            )
        
        # Возвращаем информацию о токене и пользователе
        return {
            "access_token": access_token,
            "token_type": "bearer", 
            "expires_in": ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            "user": {
                "guid": user.guid,
                "email": user.email,
                "name": user.name,
                "avatar_url": user.avatar_url,
                "profile_tariff": user.profile_tariff,
                "minutes": user.minutes
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting current token: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal server error"
        )