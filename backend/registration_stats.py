#!/usr/bin/env python3
"""
Скрипт для получения статистики регистраций пользователей с новой логикой limits
Работает с таблицей users, проверяя поле limits

Использование:
    python registration_stats.py                    # Полная статистика
    python registration_stats.py --export stats.csv # Экспорт в CSV
    python registration_stats.py --days 7           # Статистика за 7 дней
    python registration_stats.py --compact          # Краткая статистика
    python registration_stats.py --chart            # Показать график
    python registration_stats.py --recent 20        # 20 последних регистраций
"""

import sys
import os
import argparse
import csv
from datetime import datetime, timedelta
from collections import defaultdict, Counter

# Добавляем корневую директорию в PATH
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.orm import Session
from app.db import get_db
from app.models import User
from app.registration_service import RegistrationLimitService

def format_date(dt):
    """Форматирование даты для отображения"""
    return dt.strftime('%Y-%m-%d %H:%M:%S') if dt else 'N/A'

def print_header(title):
    """Печать заголовка с оформлением"""
    print(f"\n{'='*60}")
    print(f"  {title}")
    print(f"{'='*60}")

def get_registration_by_days(db: Session, days: int = 30):
    """Получить регистрации по дням за последний период"""
    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=days)
    
    # Получаем пользователей с limits=True за период
    users = db.query(User).filter(
        User.created_at >= start_date,
        User.limits == True
    ).all()
    
    # Группируем по дням
    daily_counts = defaultdict(int)
    for user in users:
        date_key = user.created_at.strftime('%Y-%m-%d')
        daily_counts[date_key] += 1
    
    return daily_counts

def print_basic_stats(db: Session):
    """Печать базовой статистики"""
    print_header("БАЗОВАЯ СТАТИСТИКА РЕГИСТРАЦИЙ")
    
    # Используем сервис для получения статистики
    service = RegistrationLimitService(db)
    stats = service.get_registration_stats()
    
    current_period = stats.get("current_period", {})
    totals = stats.get("totals", {})
    config = stats.get("config", {})
    
    print(f"📊 Текущий период ({config.get('period_days', 30)} дней):")
    print(f"   Разрешенных регистраций: {current_period.get('count', 0)} / {current_period.get('limit', 0)}")
    print(f"   Осталось мест: {current_period.get('remaining', 0)}")
    
    print(f"\n📈 Общая статистика:")
    print(f"   Всего пользователей с доступом: {totals.get('allowed_users', 0)}")
    print(f"   В очереди (limits=False): {totals.get('pending_users', 0)}")
    print(f"   За неделю: {totals.get('week_registrations', 0)}")
    print(f"   За сегодня: {totals.get('today_registrations', 0)}")

def print_daily_chart(db: Session, days: int = 30):
    """Печать графика регистраций по дням"""
    print_header(f"ГРАФИК РЕГИСТРАЦИЙ ЗА {days} ДНЕЙ")
    
    daily_counts = get_registration_by_days(db, days)
    
    if daily_counts:
        # Сортируем по дате
        sorted_days = sorted(daily_counts.items())
        max_count = max(daily_counts.values()) if daily_counts else 0
        
        print(f"📈 Максимум за день: {max_count}")
        print(f"📊 График (scale: 1 символ = 1 регистрация):\n")
        
        for date, count in sorted_days[-14:]:  # Показываем последние 14 дней
            bar = '█' * min(count, 20)  # Простой график
            print(f"   {date}: {count:2d} {bar}")
    else:
        print("   Нет данных за последние 30 дней")
    
    # Статистика по часам (сегодня)
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    today_users = db.query(User).filter(
        User.created_at >= today_start,
        User.limits == True
    ).all()
    
    if today_users:
        print(f"\n🕐 Регистрации по часам (сегодня):")
        hourly_counts = defaultdict(int)
        for user in today_users:
            hour = user.created_at.hour
            hourly_counts[hour] += 1
        
        for hour in range(24):
            count = hourly_counts[hour]
            if count > 0:
                bar = '█' * min(count, 10)
                print(f"   {hour:2d}:00 - {count} {bar}")

def print_recent_registrations(db: Session, limit: int = 10):
    """Печать последних регистраций"""
    print_header(f"ПОСЛЕДНИЕ {limit} ПОЛЬЗОВАТЕЛЕЙ С ДОСТУПОМ")
    
    recent = db.query(User).filter(
        User.limits == True
    ).order_by(User.created_at.desc()).limit(limit).all()
    
    if recent:
        print(f"{'Email':<30} {'Имя':<20} {'Дата регистрации':<20}")
        print("-" * 70)
        for user in recent:
            email = user.email[:27] + "..." if len(user.email) > 30 else user.email
            name = user.name[:17] + "..." if user.name and len(user.name) > 20 else (user.name or "N/A")
            date = format_date(user.created_at)[:19]
            print(f"{email:<30} {name:<20} {date:<20}")
    else:
        print("Нет данных о пользователях")

def print_pending_users(db: Session, limit: int = 10):
    """Печать пользователей в очереди"""
    print_header(f"ПОЛЬЗОВАТЕЛИ В ОЧЕРЕДИ (limits=False)")
    
    pending = db.query(User).filter(
        User.limits == False
    ).order_by(User.created_at.desc()).limit(limit).all()
    
    if pending:
        print(f"{'Email':<30} {'Имя':<20} {'Дата регистрации':<20}")
        print("-" * 70)
        for user in pending:
            email = user.email[:27] + "..." if len(user.email) > 30 else user.email
            name = user.name[:17] + "..." if user.name and len(user.name) > 20 else (user.name or "N/A")
            date = format_date(user.created_at)[:19]
            print(f"{email:<30} {name:<20} {date:<20}")
    else:
        print("Нет пользователей в очереди")

def export_to_csv(db: Session, filename: str):
    """Экспорт данных в CSV файл"""
    print(f"📄 Экспорт данных в {filename}...")
    
    users = db.query(User).order_by(User.created_at.desc()).all()
    
    with open(filename, 'w', newline='', encoding='utf-8') as csvfile:
        writer = csv.writer(csvfile)
        writer.writerow(['Email', 'Имя', 'Дата регистрации', 'Limits', 'Тариф', 'Минуты'])
        
        for user in users:
            writer.writerow([
                user.email,
                user.name or '',
                format_date(user.created_at),
                user.limits,
                user.profile_tariff or 'Pro',
                user.minutes or 0
            ])
    
    print(f"✅ Экспортировано {len(users)} записей")

def print_limits_analysis(db: Session):
    """Анализ распределения по limits"""
    print_header("АНАЛИЗ СТАТУСА LIMITS")
    
    total_users = db.query(User).count()
    allowed_users = db.query(User).filter(User.limits == True).count()
    pending_users = db.query(User).filter(User.limits == False).count()
    
    print(f"📊 Общее распределение:")
    print(f"   Всего пользователей: {total_users}")
    print(f"   С доступом (limits=True): {allowed_users} ({allowed_users/total_users*100:.1f}%)")
    print(f"   В очереди (limits=False): {pending_users} ({pending_users/total_users*100:.1f}%)")
    
    # Статистика по датам для пользователей с limits=False
    if pending_users > 0:
        print(f"\n📅 Регистрации в очереди по дням:")
        end_date = datetime.utcnow()
        start_date = end_date - timedelta(days=7)
        
        pending_by_day = db.query(User).filter(
            User.limits == False,
            User.created_at >= start_date
        ).all()
        
        daily_pending = defaultdict(int)
        for user in pending_by_day:
            date_key = user.created_at.strftime('%Y-%m-%d')
            daily_pending[date_key] += 1
        
        for date, count in sorted(daily_pending.items()):
            print(f"   {date}: {count}")

def main():
    parser = argparse.ArgumentParser(description='Статистика регистраций пользователей')
    parser.add_argument('--export', help='Экспорт в CSV файл')
    parser.add_argument('--days', type=int, default=30, help='Количество дней для анализа')
    parser.add_argument('--compact', action='store_true', help='Краткая статистика')
    parser.add_argument('--chart', action='store_true', help='Показать график')
    parser.add_argument('--recent', type=int, default=10, help='Количество последних регистраций')
    parser.add_argument('--pending', action='store_true', help='Показать пользователей в очереди')
    parser.add_argument('--limits-analysis', action='store_true', help='Анализ статуса limits')
    
    args = parser.parse_args()
    
    # Получаем подключение к БД
    db = next(get_db())
    
    try:
        print("📊 AI Interview Copilot - Статистика регистраций пользователей")
        print(f"⏰ Запуск: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        
        if args.export:
            export_to_csv(db, args.export)
            return
        
        if args.compact:
            print_basic_stats(db)
            return
        
        # Полная статистика
        print_basic_stats(db)
        
        if args.chart:
            print_daily_chart(db, args.days)
        
        if args.limits_analysis:
            print_limits_analysis(db)
        
        print_recent_registrations(db, args.recent)
        
        if args.pending:
            print_pending_users(db, args.recent)
        
        print(f"\n✅ Анализ завершен")
        
    except Exception as e:
        print(f"❌ Ошибка: {e}")
        import traceback
        traceback.print_exc()
    finally:
        db.close()

if __name__ == "__main__":
    main()
