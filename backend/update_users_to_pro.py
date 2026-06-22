#!/usr/bin/env python3
"""
Скрипт для обновления всех пользователей с profile_tariff = 'free' на 'Pro'
Этот скрипт выполняется один раз для миграции существующих данных.
"""

import sys
import os
from datetime import datetime

# Добавляем корневую директорию в PATH
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.orm import Session
from app.db import get_db
from app.models import User

def update_users_to_pro():
    """Обновить всех пользователей с 'free' на 'Pro'"""
    
    print("🔄 Начинаем миграцию пользователей на тариф Pro...")
    print(f"⏰ Время начала: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    
    # Получаем подключение к БД
    db = next(get_db())
    
    try:
        # Показываем статистику до обновления
        print("\n📊 Статистика ДО обновления:")
        
        total_users = db.query(User).count()
        free_users = db.query(User).filter(User.profile_tariff == 'free').count()
        pro_users = db.query(User).filter(User.profile_tariff == 'Pro').count()
        other_users = total_users - free_users - pro_users
        
        print(f"   Всего пользователей: {total_users}")
        print(f"   Free тариф: {free_users}")
        print(f"   Pro тариф: {pro_users}")
        print(f"   Другие тарифы: {other_users}")
        
        if free_users == 0:
            print("\n✅ Нет пользователей с тарифом 'free' для обновления!")
            return
        
        # Подтверждение от пользователя
        response = input(f"\n❓ Обновить {free_users} пользователей с 'free' на 'Pro'? (да/нет): ")
        if response.lower() not in ['да', 'yes', 'y']:
            print("❌ Операция отменена пользователем")
            return
        
        # Выполняем обновление
        print("\n🔄 Выполняем обновление...")
        
        # Получаем всех пользователей с 'free'
        users_to_update = db.query(User).filter(User.profile_tariff == 'free').all()
        
        updated_count = 0
        for user in users_to_update:
            user.profile_tariff = 'Pro'
            user.updated_at = datetime.utcnow()
            updated_count += 1
            
            # Показываем прогресс каждые 100 пользователей
            if updated_count % 100 == 0:
                print(f"   Обновлено: {updated_count}/{free_users}")
        
        # Сохраняем изменения
        db.commit()
        
        print(f"\n✅ Успешно обновлено {updated_count} пользователей!")
        
        # Показываем статистику после обновления
        print("\n📊 Статистика ПОСЛЕ обновления:")
        
        total_users_after = db.query(User).count()
        free_users_after = db.query(User).filter(User.profile_tariff == 'free').count()
        pro_users_after = db.query(User).filter(User.profile_tariff == 'Pro').count()
        other_users_after = total_users_after - free_users_after - pro_users_after
        
        print(f"   Всего пользователей: {total_users_after}")
        print(f"   Free тариф: {free_users_after}")
        print(f"   Pro тариф: {pro_users_after}")
        print(f"   Другие тарифы: {other_users_after}")
        
        print(f"\n🎉 Миграция завершена успешно!")
        print(f"⏰ Время завершения: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        
    except Exception as e:
        print(f"❌ Ошибка при выполнении миграции: {e}")
        db.rollback()
        import traceback
        traceback.print_exc()
    finally:
        db.close()

if __name__ == "__main__":
    update_users_to_pro()
