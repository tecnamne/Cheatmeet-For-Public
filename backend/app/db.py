from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from app.config import get_database_config, DatabaseConfig

load_dotenv()

def get_database_url():
    """Получение URL подключения к базе данных из типизированной конфигурации"""
    db_config: DatabaseConfig = get_database_config()
    
    # Сначала проверяем полный DATABASE_URL
    if db_config.url:
        return db_config.url
    
    # Если нет, собираем из отдельных параметров (уже валидированных в DatabaseConfig)
    return f"postgresql://{db_config.user}:{db_config.password}@{db_config.host}:{db_config.port}/{db_config.name}"

# Получаем URL подключения к БД
DATABASE_URL = get_database_url()
engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_db_sync():
    """Синхронная версия get_db для использования в скriptах"""
    return SessionLocal()
