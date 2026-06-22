"""
API роутер для управления тарифами
"""
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from typing import Optional
from app.db import get_db
from app.models import Tariff, User
from app.schemas import TariffResponse, TariffsListResponse
from app.auth import get_current_user_optional

router = APIRouter()

@router.get("/tariffs", response_model=TariffsListResponse)
async def get_tariffs(
    request: Request,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """
    Получение всех доступных тарифов с разделением по типам.
    Для авторизованных пользователей показывает текущий тариф.
    """
    try:
        # Получаем все активные тарифы, отсортированные по порядку отображения
        tariffs = db.query(Tariff).filter(
            Tariff.is_active == True
        ).order_by(Tariff.sort_order).all()
        
        # Разделяем тарифы по типам
        monthly_plans = []
        one_time_packages = []
        
        for tariff in tariffs:
            tariff_data = TariffResponse(
                id=tariff.id,
                name=tariff.name,
                display_name=tariff.display_name,
                tariff_type=tariff.tariff_type,
                price=tariff.price,
                price_display=tariff.price_display,
                price_period=tariff.price_period,
                minutes=tariff.minutes,
                minutes_display=tariff.minutes_display,
                subtitle=tariff.subtitle,
                main_description=tariff.main_description,
                features=tariff.features,
                is_popular=tariff.is_popular,
                button_text=tariff.button_text,
                is_current=current_user and hasattr(current_user, 'profile_tariff') and current_user.profile_tariff == tariff.name
            )
            
            if tariff.tariff_type == 'monthly':
                monthly_plans.append(tariff_data)
            else:
                one_time_packages.append(tariff_data)
        
        # Формируем информацию о текущем плане пользователя
        current_plan = None
        if current_user and hasattr(current_user, 'profile_tariff'):
            current_plan = {
                "name": getattr(current_user, 'profile_tariff', 'Free'),
                "minutes": getattr(current_user, 'minutes', 0)
            }
        
        return TariffsListResponse(
            monthly_plans=monthly_plans,
            one_time_packages=one_time_packages,
            current_plan=current_plan
        )
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка при получении тарифов: {str(e)}"
        )

@router.get("/tariffs/{tariff_id}", response_model=TariffResponse)
async def get_tariff_by_id(
    tariff_id: int,
    request: Request,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db)
):
    """
    Получение конкретного тарифа по ID
    """
    tariff = db.query(Tariff).filter(
        Tariff.id == tariff_id,
        Tariff.is_active == True
    ).first()
    
    if not tariff:
        raise HTTPException(
            status_code=404,
            detail="Тариф не найден"
        )
    
    return TariffResponse(
        id=tariff.id,
        name=tariff.name,
        display_name=tariff.display_name,
        tariff_type=tariff.tariff_type,
        price=tariff.price,
        price_display=tariff.price_display,
        price_period=tariff.price_period,
        minutes=tariff.minutes,
        minutes_display=tariff.minutes_display,
        subtitle=tariff.subtitle,
        main_description=tariff.main_description,
        features=tariff.features,
        is_popular=tariff.is_popular,
        button_text=tariff.button_text,
        is_current=current_user and hasattr(current_user, 'profile_tariff') and current_user.profile_tariff == tariff.name
    )
