from fastapi import HTTPException
from datetime import datetime
from jose import jwt, JWTError
from typing import Optional, Dict, Any
import logging
import re
import unicodedata
from pathlib import Path
from dotenv import load_dotenv
from app.config import get_auth_config, AuthConfig

load_dotenv()

# Получаем типизированную конфигурацию аутентификации
auth_config: AuthConfig = get_auth_config()
SECRET_KEY = auth_config.secret_key
ALGORITHM = auth_config.algorithm

# Настройка логирования
logger = logging.getLogger(__name__)

def health_check():
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "version": "2.0.0"
    }

def version_check():
    return {
        "version": "2.0.0",
        "build": "b245c62",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "endpoints": ["/api/profile", "/health", "/version"]
    }

def generate_slug(text: str) -> str:
    """
    Генерирует URL-дружественный slug из текста с поддержкой кириллицы
    """
    # Словарь для транслитерации кириллицы
    translit_dict = {
        'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo',
        'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm',
        'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u',
        'ф': 'f', 'х': 'h', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'sch',
        'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya',
        'А': 'A', 'Б': 'B', 'В': 'V', 'Г': 'G', 'Д': 'D', 'Е': 'E', 'Ё': 'YO',
        'Ж': 'ZH', 'З': 'Z', 'И': 'I', 'Й': 'Y', 'К': 'K', 'Л': 'L', 'М': 'M',
        'Н': 'N', 'О': 'O', 'П': 'P', 'Р': 'R', 'С': 'S', 'Т': 'T', 'У': 'U',
        'Ф': 'F', 'Х': 'H', 'Ц': 'TS', 'Ч': 'CH', 'Ш': 'SH', 'Щ': 'SCH',
        'Ъ': '', 'Ы': 'Y', 'Ь': '', 'Э': 'E', 'Ю': 'YU', 'Я': 'YA'
    }
    
    # Транслитерация кириллицы
    for cyrillic, latin in translit_dict.items():
        text = text.replace(cyrillic, latin)
    
    # Нормализация Unicode
    text = unicodedata.normalize('NFKD', text)
    
    # Приведение к нижнему регистру
    text = text.lower()
    
    # Замена пробелов и небуквенных символов на дефисы
    text = re.sub(r'[^\w\s-]', '', text)
    text = re.sub(r'[\s_-]+', '-', text)
    
    # Удаление дефисов в начале и конце
    text = text.strip('-')
    
    # Ограничение длины
    if len(text) > 100:
        text = text[:100].rstrip('-')
    
    return text or 'untitled'


# ===== УТИЛИТЫ ДЛЯ ЛИМИТОВ РЕГИСТРАЦИИ =====

def get_registration_limit_config():
    """Получение конфигурации лимитов регистрации"""
    return {
        "limit": 100,  # Максимум 100 пользователей за 30 дней
        "period_days": 30,  # Скользящий период в днях
        "contact_email": "privacy@example.com",  # Email для заявок
        "new_user_minutes": 1000  # Количество минут для новых пользователей
    }


# ===== УТИЛИТЫ ДЛЯ ЗАМЕТОК =====

def validate_notes_structure(notes: Dict[str, Any]) -> bool:
    """Валидирует структуру заметок."""
    if not isinstance(notes, dict):
        return False
    
    if "notes" not in notes:
        return False
    
    if not isinstance(notes["notes"], list):
        return False
    
    # Проверяем каждую заметку
    for note in notes["notes"]:
        if not isinstance(note, dict):
            return False
        
        required_fields = ["id", "text"]
        for field in required_fields:
            if field not in note:
                return False
        
        # Проверяем типы
        if not isinstance(note["id"], int):
            return False
        
        if not isinstance(note["text"], str):
            return False
        
        # Проверяем длину текста
        if len(note["text"]) > 1000:  # Ограничение на 1000 символов
            return False
    
    return True

def assign_note_ids(notes) -> Any:
    """Присваивает автоматические ID заметкам, если они не указаны."""
    if not notes or not notes.notes:
        return notes
    
    max_id = 0
    # Находим максимальный существующий ID
    for note in notes.notes:
        if note.id > max_id:
            max_id = note.id
    
    # Присваиваем ID заметкам без ID
    next_id = max_id + 1
    for note in notes.notes:
        if note.id <= 0:  # Если ID не указан или неверный
            note.id = next_id
            next_id += 1
        
        # Добавляем timestamp, если не указан
        if not note.created_at:
            note.created_at = datetime.utcnow()
    
    return notes

def sanitize_note_text(text: str) -> str:
    """Очищает текст заметки от вредоносного содержимого."""
    if not text:
        return ""
    
    # Обрезаем до максимальной длины
    text = text[:1000]
    
    # Убираем лишние пробелы
    text = text.strip()
    
    return text

def prepare_notes_for_storage(notes) -> Dict[str, Any]:
    """Подготавливает заметки для сохранения в БД."""
    if not notes:
        return {"notes": []}
    
    # Применяем валидацию и очистку
    notes = assign_note_ids(notes)
    
    # Очищаем текст каждой заметки
    for note in notes.notes:
        note.text = sanitize_note_text(note.text)
    
    # Преобразуем в словарь для JSON
    notes_dict = {
        "notes": []
    }
    
    for note in notes.notes:
        note_dict = {
            "id": note.id,
            "text": note.text
        }
        
        if note.created_at:
            note_dict["created_at"] = note.created_at.isoformat()
        
        notes_dict["notes"].append(note_dict)
    
    return notes_dict

def parse_notes_from_storage(notes_data: Dict[str, Any]):
    """Парсит заметки из БД в Pydantic модель."""
    from app.schemas import SessionNotesContainer, SessionNote
    
    if not notes_data or "notes" not in notes_data:
        return SessionNotesContainer()
    
    notes_list = []
    for note_data in notes_data["notes"]:
        created_at = None
        if "created_at" in note_data and note_data["created_at"]:
            try:
                created_at = datetime.fromisoformat(note_data["created_at"].replace('Z', '+00:00'))
            except:
                created_at = None
        
        note = SessionNote(
            id=note_data.get("id", 0),
            text=note_data.get("text", ""),
            category="general",  # Устанавливаем фиксированное значение для совместимости
            created_at=created_at
        )
        notes_list.append(note)
    
    return SessionNotesContainer(notes=notes_list)

def format_notes_as_markdown(notes) -> str:
    """Форматирует заметки в простой и красивый Markdown."""
    if not notes or not notes.notes:
        return "## 📝 Заметки к интервью\n\n*Заметки пока не добавлены*"
    
    markdown_content = "## 📝 Заметки к интервью\n\n"
    
    # Просто выводим все заметки подряд, красиво отформатированные
    for i, note in enumerate(notes.notes, 1):
        clean_text = note.text.strip()
        
        if len(clean_text) > 100:
            # Длинные заметки в виде блока
            markdown_content += f"**{i}.** \n\n> {clean_text}\n\n"
        else:
            # Короткие заметки списком
            markdown_content += f"**{i}.** {clean_text}\n\n"
    
    return markdown_content

def format_time_ago(created_at) -> str:
    """Форматирует время в человекочитаемый вид"""
    if not created_at:
        return 'время неизвестно'
    
    from datetime import datetime, timezone
    
    # Если created_at это строка, парсим её
    if isinstance(created_at, str):
        try:
            created_at = datetime.fromisoformat(created_at.replace('Z', '+00:00'))
        except:
            return 'время неизвестно'
    
    # Убеждаемся что время в UTC
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    
    now = datetime.now(timezone.utc)
    diff = now - created_at
    
    seconds = diff.total_seconds()
    
    if seconds < 60:
        return 'только что'
    elif seconds < 3600:
        minutes = int(seconds // 60)
        return f'{minutes} мин. назад'
    elif seconds < 86400:
        hours = int(seconds // 3600)
        return f'{hours} ч. назад'
    else:
        days = int(seconds // 86400)
        return f'{days} дн. назад'
