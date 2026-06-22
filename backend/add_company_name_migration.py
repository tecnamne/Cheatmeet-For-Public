#!/usr/bin/env python3
"""
Миграция: Добавление поля company_name в таблицу interview_projects
"""
import sys
import os
from pathlib import Path

# Добавляем путь к приложению
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# КРИТИЧЕСКИ ВАЖНО: Загружаем .env ПЕРЕД импортом app модулей
from dotenv import load_dotenv

# Загружаем .env файл
env_path = Path(__file__).parent / '.env'
if env_path.exists():
    load_dotenv(env_path)
    print(f"✅ Loaded .env from {env_path}")
else:
    print(f"⚠️  .env file not found at {env_path}")

# Теперь импортируем app модули
from app.db import engine
from sqlalchemy import text

def apply_migration():
    """Применяет миграцию для добавления поля company_name"""
    
    migration_sql = """
    -- Добавление поля company_name
    ALTER TABLE interview_projects
    ADD COLUMN IF NOT EXISTS company_name VARCHAR(255);
    """
    
    try:
        with engine.connect() as conn:
            print("Applying migration: add company_name to interview_projects...")
            conn.execute(text(migration_sql))
            conn.commit()
            print("✅ Migration applied successfully!")
            return True
    except Exception as e:
        print(f"❌ Error applying migration: {e}")
        return False

if __name__ == "__main__":
    success = apply_migration()
    sys.exit(0 if success else 1)
