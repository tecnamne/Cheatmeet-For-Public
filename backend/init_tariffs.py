"""
Скрипт для инициализации таблицы tariffs
"""
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.orm import sessionmaker
from app.db import engine, get_db
from app.models import Tariff

def init_tariffs():
    """Заполнение таблицы tariffs начальными данными"""
    
    # Создаем сессию
    db = next(get_db())
    
    try:
        # Проверяем, есть ли уже данные
        existing_tariffs = db.query(Tariff).count()
        if existing_tariffs > 0:
            print(f"Таблица tariffs уже содержит {existing_tariffs} записей. Пропускаем инициализацию.")
            return
        
        # Создаем тарифы
        tariffs_data = [
            # Месячные подписки
            {
                'name': 'Free',
                'display_name': 'Free',
                'tariff_type': 'monthly',
                'price': 0,
                'price_display': 'Бесплатно',
                'price_period': None,
                'minutes': 15,
                'minutes_display': '15 минут в месяц',
                'subtitle': 'Для знакомства с платформой',
                'main_description': 'Для первого знакомства с ИИ-помощником на собеседованиях',
                'features': ['Базовые возможности ИИ-помощника', 'Простые подсказки во время интервью', 'Ограниченный доступ к функциям'],
                'button_text': 'Начать бесплатно',
                'is_popular': False,
                'sort_order': 1
            },
            {
                'name': 'Normal',
                'display_name': 'Normal',
                'tariff_type': 'monthly',
                'price': 120000,
                'price_display': '1 200 руб.',
                'price_period': 'в месяц',
                'minutes': 1800,
                'minutes_display': '1800 минут в месяц',
                'subtitle': 'Для активного поиска работы',
                'main_description': 'Для активного поиска работы с ИИ-поддержкой на каждом собеседовании',
                'features': ['Полный доступ к ИИ-помощнику', 'Расширенная аналитика интервью', 'Персональные рекомендации по улучшению'],
                'button_text': 'Выбрать план',
                'is_popular': True,
                'sort_order': 2
            },
            {
                'name': 'Extensive',
                'display_name': 'Extensive',
                'tariff_type': 'monthly',
                'price': 250000,
                'price_display': '2 500 руб.',
                'price_period': 'в месяц',
                'minutes': 2000,
                'minutes_display': '2000 минут в месяц',
                'subtitle': 'Для профессионального роста',
                'main_description': 'Для серьезного карьерного роста с полной аналитикой и инсайтами',
                'features': ['Аналитика по каждой сессии', 'Детальная аналитика собеседований', 'Сохранение полных транскрипций', 'Конструктор резюме (в разработке)'],
                'button_text': 'Выбрать план',
                'is_popular': False,
                'sort_order': 3
            },
            # Разовые пакеты
            {
                'name': 'Session',
                'display_name': 'Session',
                'tariff_type': 'one_time',
                'price': 30000,
                'price_display': '300 руб.',
                'price_period': 'разовая покупка',
                'minutes': 90,
                'minutes_display': '90 минут в неделю',
                'subtitle': 'Для разовых собеседований',
                'main_description': 'Для подготовки к конкретному собеседованию или серии интервью',
                'features': ['ИИ-помощник в реальном времени', 'Базовые советы и подсказки', 'Анализ ответов на вопросы'],
                'button_text': 'Купить',
                'is_popular': False,
                'sort_order': 4
            },
            {
                'name': 'Week',
                'display_name': 'Week',
                'tariff_type': 'one_time',
                'price': 120000,
                'price_display': '1 200 руб.',
                'price_period': 'разовая покупка',
                'minutes': 450,
                'minutes_display': '450 минут в неделю',
                'subtitle': 'Для интенсивной недели поиска',
                'main_description': 'Для недели активных собеседований с максимальным покрытием',
                'features': ['ИИ-помощник в реальном времени', 'Расширенная аналитика сессий', 'Детальные рекомендации по улучшению', 'Сохранение результатов на неделю'],
                'button_text': 'Купить',
                'is_popular': False,
                'sort_order': 5
            }
        ]
        
        # Добавляем тарифы в базу
        for tariff_data in tariffs_data:
            tariff = Tariff(**tariff_data)
            db.add(tariff)
        
        # Сохраняем изменения
        db.commit()
        print(f"✅ Успешно добавлено {len(tariffs_data)} тарифов:")
        
        # Выводим информацию о созданных тарифах
        for tariff_data in tariffs_data:
            print(f"  - {tariff_data['name']} ({tariff_data['tariff_type']}): {tariff_data['price_display']}")
            
    except Exception as e:
        print(f"❌ Ошибка при инициализации тарифов: {e}")
        db.rollback()
        raise
    finally:
        db.close()

if __name__ == "__main__":
    init_tariffs()
