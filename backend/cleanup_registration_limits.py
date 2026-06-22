#!/usr/bin/env python3
"""
Скрипт для очистки старых записей лимитов регистрации

Этот скрипт удаляет записи регистраций старше указанного количества дней
для оптимизации базы данных и освобождения места.

Использование:
    python cleanup_registration_limits.py [--days DAYS] [--dry-run]

Аргументы:
    --days DAYS     Количество дней для хранения записей (по умолчанию 365)
    --dry-run       Показать количество записей для удаления без фактического удаления
    --force         Принудительное удаление без подтверждения

Примеры:
    python cleanup_registration_limits.py --days 180
    python cleanup_registration_limits.py --dry-run
    python cleanup_registration_limits.py --days 90 --force
"""

import argparse
import sys
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from app.db import get_db
from app.models import RegistrationLimit
from app.registration_service import RegistrationLimitService
from app.logging_config import logger

def main():
    parser = argparse.ArgumentParser(
        description="Очистка старых записей лимитов регистрации",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__
    )
    parser.add_argument(
        "--days",
        type=int,
        default=365,
        help="Количество дней для хранения записей (по умолчанию: 365)"
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Показать количество записей для удаления без фактического удаления"
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Принудительное удаление без подтверждения"
    )
    
    args = parser.parse_args()
    
    if args.days < 30:
        print("⚠️  Предупреждение: Не рекомендуется удалять записи младше 30 дней")
        print("   Это может повлиять на работу системы лимитов регистрации")
        if not args.force:
            response = input("Продолжить? (y/N): ")
            if response.lower() != 'y':
                print("Операция отменена")
                sys.exit(0)
    
    # Получаем сессию базы данных
    db = next(get_db())
    
    try:
        # Создаем сервис для работы с лимитами
        registration_service = RegistrationLimitService(db)
        
        # Вычисляем дату отсечения
        cutoff_date = datetime.utcnow() - timedelta(days=args.days)
        
        # Считаем количество записей для удаления
        records_to_delete = db.query(RegistrationLimit).filter(
            RegistrationLimit.registered_at < cutoff_date
        ).count()
        
        if records_to_delete == 0:
            print(f"✅ Записей старше {args.days} дней не найдено")
            return
        
        print(f"📊 Найдено записей для удаления: {records_to_delete}")
        print(f"📅 Будут удалены записи до: {cutoff_date.strftime('%Y-%m-%d %H:%M:%S')}")
        
        if args.dry_run:
            print("🔍 Режим предварительного просмотра - записи не будут удалены")
            
            # Показываем примеры записей для удаления
            sample_records = db.query(RegistrationLimit).filter(
                RegistrationLimit.registered_at < cutoff_date
            ).order_by(RegistrationLimit.registered_at.desc()).limit(5).all()
            
            if sample_records:
                print("\nПримеры записей для удаления:")
                for record in sample_records:
                    print(f"  - {record.email} (зарегистрирован: {record.registered_at})")
            
            return
        
        # Запрашиваем подтверждение, если не указан --force
        if not args.force:
            response = input(f"Удалить {records_to_delete} записей? (y/N): ")
            if response.lower() != 'y':
                print("Операция отменена")
                return
        
        # Выполняем очистку
        print("🧹 Начинаем очистку...")
        deleted_count = registration_service.cleanup_old_records(args.days)
        
        if deleted_count > 0:
            print(f"✅ Успешно удалено {deleted_count} записей")
            logger.info(f"Registration limits cleanup: deleted {deleted_count} records older than {args.days} days")
        else:
            print("ℹ️  Записи не были удалены (возможно, произошла ошибка)")
        
    except Exception as e:
        print(f"❌ Ошибка при выполнении очистки: {str(e)}")
        logger.error(f"Registration limits cleanup error: {str(e)}")
        sys.exit(1)
    
    finally:
        db.close()

if __name__ == "__main__":
    main()
