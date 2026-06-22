"""
Скрипт для инициализации поля low_minutes у существующих пользователей
Запускать единоразово после применения миграции
"""

import os
import sys
from pathlib import Path

# Добавляем корневую директорию проекта в Python path
project_root = Path(__file__).parent
sys.path.append(str(project_root))

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.models import User
from app.logging_config import logger
from app.db import get_db_sync
import traceback
from datetime import datetime

def initialize_low_minutes_field():
    """
    Инициализирует поле low_minutes для всех существующих пользователей:
    - low_minutes = True если minutes > 5
    - low_minutes = False если minutes <= 5
    """
    try:
        # Используем существующую систему подключения к БД
        db = get_db_sync()
        
        logger.info("Starting low_minutes field initialization for existing users")
        
        # Устанавливаем low_minutes = False для пользователей с ≤5 минутами
        low_balance_updated = db.query(User).filter(
            User.minutes <= 5
        ).update({"low_minutes": False}, synchronize_session=False)
        
        # Устанавливаем low_minutes = True для пользователей с >5 минутами
        normal_balance_updated = db.query(User).filter(
            User.minutes > 5
        ).update({"low_minutes": True}, synchronize_session=False)
        
        db.commit()
        
        total_updated = low_balance_updated + normal_balance_updated
        
        logger.info(f"Low minutes field initialization completed successfully:")
        logger.info(f"  - Users with ≤5 minutes (set to False): {low_balance_updated}")
        logger.info(f"  - Users with >5 minutes (set to True): {normal_balance_updated}")
        logger.info(f"  - Total users updated: {total_updated}")
        
        # Дополнительная статистика
        total_low_minutes = db.query(User).filter(User.low_minutes == False).count()
        total_users = db.query(User).count()
        
        logger.info(f"Final statistics:")
        logger.info(f"  - Total users with low balance warning: {total_low_minutes}")
        logger.info(f"  - Total users: {total_users}")
        
        db.close()
        
        return True
        
    except Exception as e:
        logger.error(f"Error initializing low_minutes field: {str(e)}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        
        try:
            db.rollback()
            db.close()
        except:
            pass
        
        return False

if __name__ == "__main__":
    print(f"[{datetime.now()}] Starting low_minutes field initialization...")
    
    success = initialize_low_minutes_field()
    
    if success:
        print(f"[{datetime.now()}] Low minutes field initialization completed successfully")
        exit_code = 0
    else:
        print(f"[{datetime.now()}] Low minutes field initialization failed")
        exit_code = 1
    
    sys.exit(exit_code)
