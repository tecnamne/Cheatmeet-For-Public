"""
Утилита для детального логирования WebSocket сессий
"""
import logging
import os
from datetime import datetime
from typing import Optional

class SessionLogger:
    """Логгер для записи детальных логов конкретной сессии"""
    
    def __init__(self, session_id: int, user_id: str):
        self.session_id = session_id
        self.user_id = user_id
        self.logger = None
        self.log_file_path = None
        
    def start(self):
        """Начать логирование сессии"""
        # Создаем папку для логов сессий
        logs_dir = "logs/sessions"
        os.makedirs(logs_dir, exist_ok=True)
        
        # Формируем имя файла с временной меткой
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        self.log_file_path = f"{logs_dir}/session_{self.session_id}_{timestamp}.log"
        
        # Создаем logger для этой сессии
        self.logger = logging.getLogger(f"session_{self.session_id}")
        self.logger.setLevel(logging.DEBUG)
        
        # Очищаем старые handlers если есть
        self.logger.handlers.clear()
        
        # Создаем handler для файла
        file_handler = logging.FileHandler(self.log_file_path)
        file_handler.setLevel(logging.DEBUG)
        
        # Детальный формат
        formatter = logging.Formatter(
            '%(asctime)s.%(msecs)03d - [%(levelname)s] - %(message)s',
            datefmt='%Y-%m-%d %H:%M:%S'
        )
        file_handler.setFormatter(formatter)
        
        self.logger.addHandler(file_handler)
        
        # Записываем заголовок
        self.logger.info("="*80)
        self.logger.info(f"SESSION LOG START - Session ID: {self.session_id}, User: {self.user_id}")
        self.logger.info("="*80)
        
        return self.log_file_path
    
    def log(self, level: str, message: str, **kwargs):
        """Записать сообщение в лог"""
        if not self.logger:
            return
            
        # Добавляем дополнительные данные если есть
        if kwargs:
            message = f"{message} | {kwargs}"
        
        if level.upper() == "DEBUG":
            self.logger.debug(message)
        elif level.upper() == "INFO":
            self.logger.info(message)
        elif level.upper() == "WARNING":
            self.logger.warning(message)
        elif level.upper() == "ERROR":
            self.logger.error(message)
        else:
            self.logger.info(message)
    
    def debug(self, message: str, **kwargs):
        self.log("DEBUG", message, **kwargs)
    
    def info(self, message: str, **kwargs):
        self.log("INFO", message, **kwargs)
    
    def warning(self, message: str, **kwargs):
        self.log("WARNING", message, **kwargs)
    
    def error(self, message: str, **kwargs):
        self.log("ERROR", message, **kwargs)
    
    def end(self, reason: str = "normal"):
        """Завершить логирование сессии"""
        if self.logger:
            self.logger.info("="*80)
            self.logger.info(f"SESSION LOG END - Reason: {reason}")
            self.logger.info("="*80)
            
            # Закрываем handlers
            for handler in self.logger.handlers:
                handler.close()
            
            self.logger.handlers.clear()
        
        return self.log_file_path


# Глобальный словарь активных логгеров сессий
_active_session_loggers = {}


def start_session_logging(session_id: int, user_id: str) -> str:
    """
    Начать детальное логирование сессии
    Возвращает путь к файлу лога
    """
    if session_id in _active_session_loggers:
        return _active_session_loggers[session_id].log_file_path
    
    session_logger = SessionLogger(session_id, user_id)
    log_file = session_logger.start()
    _active_session_loggers[session_id] = session_logger
    
    return log_file


def log_session_event(session_id: int, level: str, message: str, **kwargs):
    """Записать событие в лог сессии"""
    if session_id in _active_session_loggers:
        _active_session_loggers[session_id].log(level, message, **kwargs)


def end_session_logging(session_id: int, reason: str = "normal") -> Optional[str]:
    """
    Завершить логирование сессии
    Возвращает путь к файлу лога или None
    """
    if session_id in _active_session_loggers:
        log_file = _active_session_loggers[session_id].end(reason)
        del _active_session_loggers[session_id]
        return log_file
    
    return None


def get_session_log_path(session_id: int) -> Optional[str]:
    """Получить путь к файлу лога сессии"""
    if session_id in _active_session_loggers:
        return _active_session_loggers[session_id].log_file_path
    return None
