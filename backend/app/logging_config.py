import logging
import os
from datetime import datetime

def setup_logging():
    """
    Настройка системы логирования для продакшн сервера
    """
    # Создаем папку логов если её нет
    logs_dir = "logs"
    if not os.path.exists(logs_dir):
        os.makedirs(logs_dir)
    
    # Настройка основного логгера приложения
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
        handlers=[
            # Логи в файл
            logging.FileHandler(f'{logs_dir}/app.log'),
            # Логи в консоль (для systemd/supervisor)
            logging.StreamHandler()
        ]
    )
    
    # Настройка uvicorn логов
    uvicorn_logger = logging.getLogger("uvicorn")
    uvicorn_access_logger = logging.getLogger("uvicorn.access")
    
    # Файл для access логов
    uvicorn_access_handler = logging.FileHandler(f'{logs_dir}/uvicorn_access.log')
    uvicorn_access_handler.setFormatter(
        logging.Formatter('%(asctime)s - %(levelname)s - %(message)s')
    )
    uvicorn_access_logger.addHandler(uvicorn_access_handler)
    
    # Отдельный файл для WebSocket и Deepgram логов с DEBUG уровнем
    websocket_logger = logging.getLogger("app.websocket_transcription")
    websocket_candidate_logger = logging.getLogger("app.websocket_candidate_transcription")
    deepgram_logger = logging.getLogger("app.deepgram_service")
    
    websocket_handler = logging.FileHandler(f'{logs_dir}/websocket_debug.log')
    websocket_handler.setLevel(logging.DEBUG)
    websocket_handler.setFormatter(
        logging.Formatter('%(asctime)s - %(name)s - [%(levelname)s] - %(funcName)s:%(lineno)d - %(message)s')
    )
    
    websocket_logger.addHandler(websocket_handler)
    websocket_logger.setLevel(logging.DEBUG)
    
    websocket_candidate_logger.addHandler(websocket_handler)
    websocket_candidate_logger.setLevel(logging.DEBUG)
    
    deepgram_logger.addHandler(websocket_handler)
    deepgram_logger.setLevel(logging.DEBUG)
    
    return logging.getLogger(__name__)

# Инициализация при импорте
logger = setup_logging()
