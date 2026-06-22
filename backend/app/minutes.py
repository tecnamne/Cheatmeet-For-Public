from fastapi import Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from app.db import get_db
from app.auth import get_current_user, verify_admin_api_key
from app.models import User
from app.schemas import AddMinutesRequest, AddMinutesResponse, UserMinutesResponse
from app.logging_config import logger
from app.sentry_config import capture_interview_error
from datetime import datetime


async def add_minutes_to_user(
    request: AddMinutesRequest,
    http_request: Request,
    db: Session = Depends(get_db),
    admin_verified: bool = Depends(verify_admin_api_key)
):
    """
    Административное начисление минут конкретному пользователю
    Требует заголовок X-Admin-API-Key для аутентификации
    
    POST /api/backend/minutes/add
    """
    try:
        logger.info(f"Admin: Adding {request.minutes} minutes to user {request.user_guid} from {http_request.client.host if http_request.client else 'unknown'}")
        
        # Валидация входных данных
        if request.minutes <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Количество минут должно быть положительным числом"
            )
        
        if request.minutes > 10000:  # Защита от случайных больших чисел
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Количество минут не может превышать 10000 за раз"
            )
        
        # Находим пользователя
        user = db.query(User).filter(User.guid == request.user_guid).first()
        if not user:
            logger.warning(f"User not found for minutes addition: {request.user_guid}")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Пользователь с GUID {request.user_guid} не найден"
            )
        
        # Проверяем, что аккаунт не удален
        if user.deleted_at is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Нельзя начислить минуты удаленному аккаунту"
            )
        
        # Сохраняем текущее количество минут
        previous_minutes = user.minutes or 0
        
        # Начисляем минуты
        user.minutes = previous_minutes + request.minutes
        
        # Если после начисления минут стало >5, устанавливаем low_minutes = True
        if user.minutes > 5:
            user.low_minutes = True
        
        user.updated_at = datetime.utcnow()
        
        # Сохраняем изменения
        db.commit()
        db.refresh(user)
        
        reason_log = f" (Причина: {request.reason})" if request.reason else ""
        client_ip = http_request.client.host if http_request.client else 'unknown'
        logger.info(f"Admin operation: Successfully added {request.minutes} minutes to user {user.email} (GUID: {user.guid}) "
                   f"from {client_ip}. Previous: {previous_minutes}, New: {user.minutes}{reason_log}")
        
        return AddMinutesResponse(
            success=True,
            message=f"Успешно начислено {request.minutes} минут пользователю {user.email}",
            user_guid=user.guid,
            minutes_added=request.minutes,
            total_minutes=user.minutes,
            previous_minutes=previous_minutes
        )
        
    except HTTPException:
        # Перебрасываем HTTP исключения как есть
        raise
    except Exception as e:
        logger.error(f"Error adding minutes to user {request.user_guid}: {str(e)}", exc_info=True)
        db.rollback()
        
        # Отправляем ошибку в Sentry
        capture_interview_error(
            error_type="add_minutes_error",
            session_id=None,
            user_guid=request.user_guid,
            error_message=str(e),
            error_type_class=type(e).__name__,
            additional_data={
                "minutes_to_add": request.minutes,
                "reason": request.reason
            }
        )
        
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Внутренняя ошибка при начислении минут: {str(e)}"
        )


async def get_user_minutes(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Получение информации о минутах пользователя
    
    GET /api/backend/minutes/user/{user_id}
    """
    try:
        logger.info(f"Getting minutes info for user {user_id}")
        
        # Находим пользователя
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            logger.warning(f"User not found for minutes check: {user_id}")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Пользователь с ID {user_id} не найден"
            )
        
        # Проверяем, что аккаунт не удален
        if user.deleted_at is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Аккаунт был удален"
            )
        
        logger.info(f"User {user.email} (ID: {user.id}) has {user.minutes} minutes")
        
        return UserMinutesResponse(
            user_id=user.id,
            current_minutes=user.minutes or 0,
            profile_tariff=user.profile_tariff or 'Pro',
            email=user.email,
            name=user.name or 'Не указано'
        )
        
    except HTTPException:
        # Перебрасываем HTTP исключения как есть
        raise
    except Exception as e:
        logger.error(f"Error getting minutes for user {user_id}: {str(e)}", exc_info=True)
        
        # Отправляем ошибку в Sentry
        capture_interview_error(
            error_type="get_user_minutes_error",
            session_id=None,
            user_id=user_id,
            error_message=str(e),
            error_type_class=type(e).__name__
        )
        
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Внутренняя ошибка при получении информации о минутах: {str(e)}"
        )


async def get_my_minutes(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Получение информации о минутах текущего пользователя
    
    GET /api/backend/minutes/my
    """
    try:
        logger.info(f"Getting my minutes info for user {current_user.guid}")
        
        # Проверяем, что аккаунт не удален
        if current_user.deleted_at is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Аккаунт был удален"
            )
        
        # Обновляем данные из БД на случай изменений
        db.refresh(current_user)
        
        logger.info(f"User {current_user.email} (ID: {current_user.guid}) has {current_user.minutes} minutes")
        
        return UserMinutesResponse(
            user_guid=current_user.guid,
            current_minutes=current_user.minutes or 0,
            profile_tariff=current_user.profile_tariff or 'Pro',
            email=current_user.email,
            name=current_user.name or 'Не указано'
        )
        
    except HTTPException:
        # Перебрасываем HTTP исключения как есть
        raise
    except Exception as e:
        logger.error(f"Error getting my minutes for user {current_user.guid}: {str(e)}", exc_info=True)
        
        # Отправляем ошибку в Sentry
        capture_interview_error(
            error_type="get_my_minutes_error",
            session_id=None,
            user_guid=current_user.guid,
            error_message=str(e),
            error_type_class=type(e).__name__
        )
        
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Внутренняя ошибка при получении информации о минутах: {str(e)}"
        )


async def get_user_minutes_admin(
    user_guid: str,
    http_request: Request,
    db: Session = Depends(get_db),
    admin_verified: bool = Depends(verify_admin_api_key)
):
    """
    Административное получение информации о минутах пользователя
    Требует заголовок X-Admin-API-Key для аутентификации
    
    GET /api/backend/minutes/admin/user/{user_guid}
    """
    try:
        client_ip = http_request.client.host if http_request.client else 'unknown'
        logger.info(f"Admin: Getting minutes info for user {user_guid} from {client_ip}")
        
        # Находим пользователя
        user = db.query(User).filter(User.guid == user_guid).first()
        if not user:
            logger.warning(f"Admin request: User not found for minutes check: {user_guid}")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Пользователь с GUID {user_guid} не найден"
            )
        
        # Для админа показываем информацию даже об удаленных аккаунтах
        logger.info(f"Admin request: User {user.email} (GUID: {user.guid}) has {user.minutes} minutes, "
                   f"deleted_at: {user.deleted_at}")
        
        return UserMinutesResponse(
            user_guid=user.guid,
            current_minutes=user.minutes or 0,
            profile_tariff=user.profile_tariff or 'Pro',
            email=user.email,
            name=user.name or 'Не указано'
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Admin error getting minutes for user {user_guid}: {str(e)}", exc_info=True)
        
        capture_interview_error(
            error_type="admin_get_minutes_error",
            session_id=None,
            user_guid=user_guid,
            error_message=str(e),
            error_type_class=type(e).__name__,
            additional_data={
                "admin_request": True,
                "client_ip": http_request.client.host if http_request.client else 'unknown'
            }
        )
        
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Внутренняя ошибка при получении информации о минутах: {str(e)}"
        )

async def get_minutes_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Проактивная проверка статуса минут пользователя перед инициализацией сессии
    
    GET /api/backend/user/minutes-status
    """
    try:
        logger.info(f"Minutes status check for user {current_user.guid}")
        
        user = db.query(User).filter(User.guid == current_user.guid).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Пользователь не найден"
            )
        
        # Проверяем поле low_minutes
        # Если low_minutes = true, то всё нормально
        # Если low_minutes = false, то показать предупреждение
        warning_message = None
        if not user.low_minutes:  # Если false - показываем предупреждение
            warning_message = f"У вас осталось всего {user.minutes} минут. Пополните баланс для продолжения собеседований."
        
        from app.schemas import MinutesStatusResponse
        return MinutesStatusResponse(
            minutes_remaining=user.minutes,
            low_minutes=user.low_minutes,
            warning_message=warning_message
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting minutes status for user {current_user.guid}: {str(e)}")
        
        # Отправляем информацию об ошибке в Sentry
        capture_interview_error(
            error_type="minutes_status_check_error",
            session_id=None,
            user_guid=current_user.guid,
            error_message=str(e),
            error_type_class=type(e).__name__
        )
        
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Внутренняя ошибка при проверке статуса минут: {str(e)}"
        )
