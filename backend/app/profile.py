from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session
from app.db import get_db
from app.auth import get_current_user_hybrid
from app.models import User
from app.schemas import UpdateProfileRequest
from datetime import datetime
from app.amplitude_service import AmplitudeService
from app.amplitude_schemas import ProfileUpdatedEvent
from app.logging_config import logger

# Инициализируем Amplitude service
amplitude_service = AmplitudeService()

async def get_profile_info(db: Session = Depends(get_db), current_user: User = Depends(get_current_user_hybrid)):
    """
    Получение информации о профиле пользователя
    """
    user = db.query(User).filter(User.guid == current_user.guid).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")    
    return {
        "id": str(user.guid),
        "name": user.name,
        "email": user.email,
        "experience": user.experience,
        "plan": user.profile_tariff,
        "features": {
            "minutes_remaining": user.minutes
        },
        "created_at": user.created_at.isoformat() if user.created_at else None,
        "updated_at": user.updated_at.isoformat() if user.updated_at else None
    }

async def update_profile_info(request: UpdateProfileRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user_hybrid)):
    """
    Обновление информации профиля
    """
    user = db.query(User).filter(User.guid == current_user.guid).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Отслеживаем какие поля обновляются
    updated_fields = []
    
    # Обновляем только переданные поля
    if request.name is not None:
        user.name = request.name
        updated_fields.append("name")
    if request.experience is not None:
        user.experience = request.experience
        updated_fields.append("experience")
    
    user.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(user)
    
    # Подсчитываем процент заполнения профиля
    total_fields = 3  # name, email, experience
    filled_fields = 0
    if user.name: filled_fields += 1
    if user.email: filled_fields += 1
    if user.experience: filled_fields += 1
    completion_percentage = (filled_fields / total_fields) * 100
    
    # Отправляем событие в Amplitude
    if updated_fields:  # Только если что-то действительно обновилось
        try:
            profile_updated_event = ProfileUpdatedEvent(
                user_id=str(user.guid),
                updated_fields=updated_fields,
                profile_completion_percentage=completion_percentage
            )
            await amplitude_service.track_event_schema(profile_updated_event)
            logger.info(f"Profile update tracked in Amplitude for user {user.guid}, fields: {updated_fields}")
        except Exception as e:
            logger.error(f"Failed to track profile update in Amplitude for user {user.guid}: {str(e)}")
    
    return {
        "success": True,
        "message": "Профиль успешно обновлен",
        "profile": {
            "id": str(user.guid),
            "name": user.name,
            "email": user.email,
            "experience": user.experience,
            "updated_at": user.updated_at.isoformat()
        }    }
