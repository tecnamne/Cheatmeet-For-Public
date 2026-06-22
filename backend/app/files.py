import os
import time
import re
import logging
import unicodedata
import hashlib
from pathlib import Path
from typing import Dict, List, Tuple, Optional
from fastapi import Depends, UploadFile, HTTPException, File
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.db import get_db
from app.auth import get_current_user_hybrid
from app.models import User, UserFile
from datetime import datetime
from app.amplitude_service import AmplitudeService
from app.amplitude_schemas import ResumeUploadedEvent, ResumeReplacedEvent, ResumeDeletedEvent

logger = logging.getLogger(__name__)

# Инициализируем Amplitude service
amplitude_service = AmplitudeService()

class FileSecurityValidator:
    """Класс для валидации безопасности файлов"""
    
    # Magic numbers (файловые сигнатуры) для различных форматов
    MAGIC_NUMBERS = {
        'application/pdf': [
            b'%PDF-',  # PDF файлы
        ],
        'application/msword': [
            b'\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1',  # MS Office 97-2003 (DOC)
            b'\x50\x4B\x03\x04',  # ZIP-based (может быть DOCX с неправильным MIME)
        ],
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [
            b'\x50\x4B\x03\x04',  # DOCX (ZIP archive)
            b'\x50\x4B\x05\x06',  # Empty ZIP
            b'\x50\x4B\x07\x08',  # ZIP with different signature
        ]
    }
    
    # Опасные расширения, которые нельзя загружать
    DANGEROUS_EXTENSIONS = {
        '.exe', '.bat', '.cmd', '.com', '.pif', '.scr', '.vbs', '.vbe', 
        '.js', '.jse', '.ws', '.wsf', '.wsc', '.wsh', '.ps1', '.ps1xml',
        '.ps2', '.ps2xml', '.psc1', '.psc2', '.msh', '.msh1', '.msh2',
        '.mshxml', '.msh1xml', '.msh2xml', '.scf', '.lnk', '.inf',
        '.reg', '.doc.exe', '.pdf.exe', '.jar', '.class', '.sh', '.py',
        '.rb', '.pl', '.php', '.asp', '.aspx', '.jsp', '.war'
    }
    
    # Подозрительные паттерны в содержимом
    SUSPICIOUS_PATTERNS = [
        b'<script',
        b'javascript:',
        b'vbscript:',
        b'onload=',
        b'onerror=',
        b'eval(',
        b'document.write',
        b'innerHTML',
        b'fromCharCode',
        b'ActiveXObject',
        b'XMLHttpRequest',
        b'shell.application',
        b'wscript.shell',
        b'powershell',
        b'cmd.exe',
        b'/bin/sh',
        b'/bin/bash',
    ]
    
    @staticmethod
    def validate_magic_numbers(content: bytes, content_type: str) -> bool:
        """Проверка magic numbers файла"""
        if content_type not in FileSecurityValidator.MAGIC_NUMBERS:
            return False
        
        allowed_signatures = FileSecurityValidator.MAGIC_NUMBERS[content_type]
        
        # Проверяем первые 50 байт на наличие валидных сигнатур
        header = content[:50]
        
        for signature in allowed_signatures:
            if header.startswith(signature):
                return True
        
        # Дополнительная проверка для ZIP-based файлов (DOCX)
        if content_type == 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
            return FileSecurityValidator._validate_docx_structure(content)
        
        return False
    
    @staticmethod
    def _validate_docx_structure(content: bytes) -> bool:
        """Дополнительная валидация структуры DOCX файла"""
        try:
            import zipfile
            import io
            
            # Пытаемся открыть как ZIP архив
            zip_buffer = io.BytesIO(content)
            with zipfile.ZipFile(zip_buffer, 'r') as zip_file:
                file_list = zip_file.namelist()
                
                # Проверяем обязательные файлы для DOCX
                required_files = ['[Content_Types].xml', 'word/document.xml']
                return all(any(f.endswith(req) for f in file_list) for req in required_files)
        except:
            return False
    
    @staticmethod
    def scan_content_security(content: bytes) -> List[str]:
        """Сканирование содержимого на подозрительные паттерны"""
        threats = []
        
        # Проверяем на подозрительные паттерны
        for pattern in FileSecurityValidator.SUSPICIOUS_PATTERNS:
            if pattern in content.lower():
                threats.append(f"Подозрительный код: {pattern.decode('utf-8', errors='ignore')}")
        
        # Проверяем на исполняемые файлы, замаскированные под документы
        if content.startswith(b'MZ'):  # Windows PE header
            threats.append("Обнаружен исполняемый PE файл")
        
        if content.startswith(b'\x7fELF'):  # Linux ELF header
            threats.append("Обнаружен исполняемый ELF файл")
        
        # Проверяем на наличие макросов в Office документах
        if b'macrosheet' in content.lower() or b'auto_open' in content.lower():
            threats.append("Обнаружены потенциально опасные макросы")
        
        return threats
    
    @staticmethod
    def advanced_filename_sanitization(filename: str) -> str:
        """Расширенная санитизация имени файла"""
        if not filename:
            return "unnamed_file.pdf"
        
        # Unicode нормализация
        filename = unicodedata.normalize('NFKD', filename)
        
        # Удаляем путь из имени файла
        filename = os.path.basename(filename)
        
        # Удаляем опасные символы и пути
        dangerous_chars = r'[<>:"/\\|?*\x00-\x1f\x7f-\x9f]'
        filename = re.sub(dangerous_chars, '_', filename)
        
        # Удаляем относительные пути
        filename = re.sub(r'\.\./', '', filename)
        filename = re.sub(r'\.\.\\', '', filename)
        filename = filename.replace('..', '_')
        
        # Удаляем множественные точки и подчеркивания
        filename = re.sub(r'\.+', '.', filename)
        filename = re.sub(r'_+', '_', filename)
        
        # Проверяем на зарезервированные имена Windows
        reserved_names = {
            'CON', 'PRN', 'AUX', 'NUL', 'COM1', 'COM2', 'COM3', 'COM4',
            'COM5', 'COM6', 'COM7', 'COM8', 'COM9', 'LPT1', 'LPT2', 'LPT3',
            'LPT4', 'LPT5', 'LPT6', 'LPT7', 'LPT8', 'LPT9'
        }
        
        name_without_ext = os.path.splitext(filename)[0].upper()
        if name_without_ext in reserved_names:
            filename = f"file_{filename}"
        
        # Ограничиваем длину имени файла
        if len(filename) > 100:
            name, ext = os.path.splitext(filename)
            filename = name[:95] + ext
        
        # Проверяем на опасные двойные расширения
        lower_filename = filename.lower()
        for dangerous_ext in FileSecurityValidator.DANGEROUS_EXTENSIONS:
            if dangerous_ext in lower_filename:
                filename = filename.replace(dangerous_ext, '_dangerous_ext_removed')
        
        # Убираем ведущие и завершающие точки/пробелы
        filename = filename.strip('. ')
        
        # Если имя файла стало пустым, даем дефолтное имя
        if not filename or filename == '.':
            filename = f"sanitized_file_{int(time.time())}.pdf"
        
        return filename

    def validate_file_size(self, content: bytes) -> bool:
        """Проверка размера файла"""
        if len(content) > FileManager.MAX_FILE_SIZE:
            raise HTTPException(
                status_code=400,
                detail=f"Размер файла превышает лимит ({FileManager.MAX_FILE_SIZE / 1024 / 1024:.1f}MB)"
            )
        return True

    def scan_for_malicious_content(self, content: bytes) -> bool:
        """Сканирование содержимого на подозрительные паттерны"""
        # Проверяем на подозрительные паттерны
        for pattern in self.SUSPICIOUS_PATTERNS:
            if pattern in content.lower():
                return True
        
        # Проверяем на исполняемые файлы, замаскированные под документы
        if content.startswith(b'MZ'):  # Windows PE header
            return True
        
        if content.startswith(b'\x7fELF'):  # Linux ELF header
            return True
        
        # Проверяем на наличие макросов в Office документах
        if b'macrosheet' in content.lower() or b'auto_open' in content.lower():
            return True
        
        return False

class FileManager:
    BASE_DIR = "./app/user_data/users"  # Относительный путь от корня проекта
    MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB
    ALLOWED_MIME_TYPES = {
        'application/pdf': '.pdf',
        'application/msword': '.doc',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx'
    }
    
    @staticmethod
    def get_user_path(user_id: int) -> Path:
        return Path(FileManager.BASE_DIR) / str(user_id)
    
    @staticmethod
    def get_resume_directory(user_id: int) -> Path:
        return FileManager.get_user_path(user_id) / "resumes"
    
    @staticmethod
    def ensure_directory_exists(path: Path):
        path.mkdir(parents=True, exist_ok=True)
    
    @staticmethod
    def sanitize_filename(filename: str) -> str:
        """Базовая санитизация (используется FileSecurityValidator для расширенной)"""
        return FileSecurityValidator.advanced_filename_sanitization(filename)
    
    @staticmethod
    async def comprehensive_file_validation(filename: str, content: bytes, content_type: str):
        """Комплексная валидация безопасности файла"""
        validator = FileSecurityValidator()
        
        # 1. Проверка MIME типа
        if content_type not in FileManager.ALLOWED_MIME_TYPES:
            raise HTTPException(
                status_code=400,
                detail=f"Неподдерживаемый MIME-тип: {content_type}. Поддерживаются: PDF, DOC, DOCX"
            )
        
        # 2. Проверка размера файла
        if len(content) > FileManager.MAX_FILE_SIZE:
            raise HTTPException(
                status_code=400,
                detail="Размер файла превышает максимально допустимый (10MB)"
            )
        
        # 3. Проверка magic numbers (сигнатуры файла)
        if not validator.validate_magic_numbers(content, content_type):
            raise HTTPException(
                status_code=400,
                detail="Содержимое файла не соответствует заявленному типу"
            )
        
        # 4. Проверка расширения файла
        expected_ext = FileManager.ALLOWED_MIME_TYPES.get(content_type)
        if expected_ext and not filename.lower().endswith(expected_ext):
            raise HTTPException(
                status_code=400,
                detail=f"Расширение файла не соответствует типу. Ожидается: {expected_ext}"
            )
        
        # 5. Сканирование содержимого на подозрительный контент
        if validator.scan_for_malicious_content(content):
            raise HTTPException(
                status_code=400,
                detail="Файл содержит потенциально опасный контент"
            )
        
        # 6. Проверка имени файла на безопасность
        safe_filename = validator.advanced_filename_sanitization(filename)
        if not safe_filename:
            raise HTTPException(
                status_code=400,
                detail="Недопустимое имя файла"
            )
        
        # 7. Дополнительная проверка на path traversal атаки
        if '..' in filename or '/' in filename or '\\' in filename:
            if filename != safe_filename:  # Если имя было изменено санитизацией
                raise HTTPException(
                    status_code=400,
                    detail="Обнаружена попытка path traversal атаки в имени файла"
                )
        
        return True

    @staticmethod
    def generate_resume_filename(original_name: str) -> str:
        timestamp = int(time.time())
        safe_name = FileManager.sanitize_filename(original_name)
        return f"resume_{timestamp}_{safe_name}"

async def upload_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
):
    """
    Загрузка резюме пользователя с улучшенной системой безопасности
    """
    logger.info(f"Starting secure resume upload for user {current_user.guid}, file: {file.filename}")
    
    try:
        # Читаем содержимое файла
        logger.info("Reading file content for security validation...")
        content = await file.read()
        file_size = len(content)
        
        logger.info(f"File info - Content-Type: {file.content_type}, Size: {file_size} bytes ({file_size / 1024 / 1024:.2f} MB)")
        
        # Комплексная валидация безопасности
        await FileManager.comprehensive_file_validation(file.filename, content, file.content_type)
        logger.info(f"File security validation passed for user {current_user.guid}, file: {file.filename}")
        
        # Генерируем безопасное имя файла
        validator = FileSecurityValidator()
        safe_filename = validator.advanced_filename_sanitization(file.filename)
        logger.info(f"Using sanitized filename: {safe_filename}")
        
        logger.info("Security validation passed, creating directory structure...")
    
    except HTTPException as he:
        logger.error(f"HTTP Exception during security validation: {he.detail}")
        raise
    except Exception as e:
        logger.error(f"Unexpected error during file security validation: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка при валидации файла: {str(e)}"
        )
    
    try:
        # Создание директории пользователя
        resume_dir = FileManager.get_resume_directory(current_user.guid)
        FileManager.ensure_directory_exists(resume_dir)
        
        # Генерация безопасного имени файла
        stored_filename = FileManager.generate_resume_filename(safe_filename)
        file_path = resume_dir / stored_filename
        
        logger.info(f"Saving secure file to: {file_path}")
        
        # Сохранение файла с дополнительной проверкой пути
        resolved_path = file_path.resolve()
        expected_base = Path(FileManager.BASE_DIR).resolve()
        
        # Проверка на Path Traversal атаку
        if not str(resolved_path).startswith(str(expected_base)):
            logger.error(f"Path traversal attempt detected: {resolved_path}")
            raise HTTPException(
                status_code=400,
                detail="Недопустимый путь для сохранения файла"
            )
        
        # Сохранение файла
        with open(file_path, "wb") as f:
            f.write(content)
        
        logger.info("File saved successfully, updating database...")
        
        # Деактивация старых резюме
        db.query(UserFile).filter(
            UserFile.user_guid == current_user.guid,
            UserFile.file_type == 'resume',
            UserFile.is_active == True
        ).update({"is_active": False})
        
        # Вычисляем hash файла для кэширования
        file_hash = hashlib.md5(content).hexdigest()
        logger.info(f"File hash calculated: {file_hash}")
        
        # НОВОЕ: Предварительная обработка резюме - извлечение текста
        extracted_text = None
        extraction_status = "pending"
        
        try:
            # Импортируем GeminiService здесь чтобы избежать циклического импорта
            from app.gemini_service import GeminiService
            
            logger.info("Starting text extraction from resume...")
            gemini_service = GeminiService()
            extracted_text = gemini_service.extract_resume_text(str(file_path))
            
            if extracted_text and len(extracted_text.strip()) > 0:
                extraction_status = "success"
                logger.info(f"Text extraction successful, extracted {len(extracted_text)} characters")
            else:
                extraction_status = "failed"
                logger.warning("Text extraction returned empty result")
                
        except Exception as e:
            extraction_status = "failed"
            logger.error(f"Error during text extraction: {str(e)}")
            # Не прерываем загрузку файла из-за ошибки извлечения текста
        
        # Сохранение информации в БД с безопасным именем и извлеченным текстом
        user_file = UserFile(
            user_guid=current_user.guid,
            file_type='resume',
            original_filename=safe_filename,  # Используем безопасное имя
            stored_filename=stored_filename,
            file_path=str(file_path),
            file_size=len(content),
            mime_type=file.content_type,
            uploaded_at=datetime.utcnow(),
            is_active=True,
            # Новые поля для оптимизации
            extracted_text=extracted_text,
            extraction_status=extraction_status,
            file_hash=file_hash
        )
        db.add(user_file)
        db.commit()
        db.refresh(user_file)
        
        logger.info(f"Resume upload completed successfully for user {current_user.guid}")
        
        # Отправляем событие в Amplitude
        try:
            resume_uploaded_event = ResumeUploadedEvent(
                user_id=str(current_user.guid),
                file_size=len(content),
                file_type=file.content_type
            )
            await amplitude_service.track_event_schema(resume_uploaded_event)
            logger.info(f"Resume upload tracked in Amplitude for user {current_user.guid}")
        except Exception as e:
            logger.error(f"Failed to track resume upload in Amplitude for user {current_user.guid}: {str(e)}")
        
        response_data = {
            "success": True,
            "message": "Резюме успешно загружено и проверено системой безопасности",
            "file_id": user_file.id,
            "filename": safe_filename,
            "size": len(content),
        }
        
        return response_data
        
    except OSError as e:
        logger.error(f"OSError in upload_resume: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка при сохранении файла на сервере: {str(e)}"
        )
    except Exception as e:
        logger.error(f"Exception in upload_resume: {str(e)}", exc_info=True)
        
        # Удаляем файл, если он был создан, но произошла ошибка с БД
        if 'file_path' in locals() and file_path.exists():
            try:
                file_path.unlink()
                logger.info(f"Cleaned up file: {file_path}")
            except Exception as cleanup_error:
                logger.error(f"Failed to cleanup file: {cleanup_error}")
        
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Внутренняя ошибка сервера при загрузке файла: {str(e)}"
        )

async def replace_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
):
    """
    Замена существующего резюме пользователя новым файлом с комплексной проверкой безопасности
    """
    logger.info(f"Starting resume replacement for user {current_user.guid}, file: {file.filename}")
    
    # Комплексная проверка безопасности файла
    content = await file.read()
    security_validator = FileSecurityValidator()
    
    try:
        # Выполняем комплексную проверку файла
        await FileManager.comprehensive_file_validation(file.filename, content, file.content_type)
        logger.info(f"File security validation passed for user {current_user.guid}, file: {file.filename}")
    except HTTPException as e:
        logger.warning(f"File security validation failed for user {current_user.guid}: {e.detail}")
        raise e
    except Exception as e:
        logger.error(f"Unexpected error during file validation: {str(e)}")
        raise HTTPException(status_code=500, detail="Ошибка валидации файла")
    
    try:
        # Получаем текущее активное резюме для получения информации о старом файле
        current_resume = db.query(UserFile).filter(
            UserFile.user_guid == current_user.guid,
            UserFile.file_type == 'resume',
            UserFile.is_active == True
        ).first()
        
        # Создание директории пользователя
        resume_dir = FileManager.get_resume_directory(current_user.guid)
        FileManager.ensure_directory_exists(resume_dir)
        
        # Генерация безопасного имени файла
        safe_filename = security_validator.advanced_filename_sanitization(file.filename)
        stored_filename = FileManager.generate_resume_filename(safe_filename)
        file_path = resume_dir / stored_filename
        
        # Сохранение нового файла
        with open(file_path, "wb") as f:
            f.write(content)
        
        # Деактивация старых резюме и получение путей для удаления старых файлов
        old_resumes = db.query(UserFile).filter(
            UserFile.user_guid == current_user.guid,
            UserFile.file_type == 'resume',
            UserFile.is_active == True
        ).all()
        
        # Сохраняем пути старых файлов для последующего удаления
        old_file_paths = []
        for old_resume in old_resumes:
            if old_resume.file_path:
                old_file_paths.append(Path(old_resume.file_path))
        
        # Деактивируем старые записи
        db.query(UserFile).filter(
            UserFile.user_guid == current_user.guid,
            UserFile.file_type == 'resume',
            UserFile.is_active == True
        ).update({"is_active": False})
        
        # Создание новой записи в БД
        user_file = UserFile(
            user_guid=current_user.guid,
            file_type='resume',
            original_filename=safe_filename,  # Сохраняем безопасное имя
            stored_filename=stored_filename,
            file_path=str(file_path),
            file_size=len(content),
            mime_type=file.content_type,
            uploaded_at=datetime.utcnow(),
            is_active=True
        )
        db.add(user_file)
        db.commit()
        db.refresh(user_file)
        
        # Удаление старых файлов после успешного сохранения в БД
        deleted_files = []
        for old_path in old_file_paths:
            try:
                if old_path.exists():
                    old_path.unlink()
                    deleted_files.append(str(old_path))
                    logger.info(f"Deleted old resume file: {old_path}")
            except Exception as delete_error:
                logger.warning(f"Failed to delete old file {old_path}: {delete_error}")
        
        response_data = {
            "success": True,
            "message": "Резюме успешно заменено",
            "file_id": user_file.id,
            "filename": safe_filename,  # Возвращаем безопасное имя
            "size": len(content),
            "uploaded_at": user_file.uploaded_at.isoformat()
        }
        
        # Добавляем информацию о предыдущем файле если он был
        if current_resume:
            response_data["previous_file"] = {
                "filename": current_resume.original_filename,
                "replaced_at": datetime.utcnow().isoformat()
            }
        
        if deleted_files:
            response_data["deleted_old_files"] = deleted_files
        
        # Отправляем событие в Amplitude
        try:
            resume_replaced_event = ResumeReplacedEvent(
                user_id=str(current_user.guid),
                file_size=len(content),
                file_type=file.content_type,
                previous_resume_existed=bool(current_resume)
            )
            await amplitude_service.track_event_schema(resume_replaced_event)
            logger.info(f"Resume replacement tracked in Amplitude for user {current_user.guid}")
        except Exception as e:
            logger.error(f"Failed to track resume replacement in Amplitude for user {current_user.guid}: {str(e)}")
            
        return response_data
        
    except OSError as e:
        logger.error(f"OSError in replace_resume: {str(e)}")
        # Удаляем новый файл, если он был создан, но произошла ошибка
        if 'file_path' in locals() and file_path.exists():
            try:
                file_path.unlink()
                logger.info(f"Cleaned up new file after error: {file_path}")
            except Exception as cleanup_error:
                logger.error(f"Failed to cleanup new file: {cleanup_error}")
        
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка при сохранении файла на сервере: {str(e)}"
        )
    except Exception as e:
        logger.error(f"Exception in replace_resume: {str(e)}", exc_info=True)
        
        # Удаляем новый файл, если он был создан, но произошла ошибка с БД
        if 'file_path' in locals() and file_path.exists():
            try:
                file_path.unlink()
                logger.info(f"Cleaned up new file after error: {file_path}")
            except Exception as cleanup_error:
                logger.error(f"Failed to cleanup new file: {cleanup_error}")
        
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Внутренняя ошибка сервера при замене файла: {str(e)}"
        )

async def get_current_resume(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
):
    """
    Получение информации о текущем активном резюме пользователя
    """
    try:
        # Ищем активное резюме пользователя
        current_resume = db.query(UserFile).filter(
            UserFile.user_guid == current_user.guid,
            UserFile.file_type == 'resume',
            UserFile.is_active == True
        ).first()
        
        if not current_resume:
            raise HTTPException(
                status_code=404,
                detail="Резюме не найдено"
            )
        
        # Проверяем, что файл существует на диске
        file_path = Path(current_resume.file_path)
        if not file_path.exists():
            # Если файл не существует, деактивируем запись в БД
            current_resume.is_active = False
            db.commit()
            raise HTTPException(
                status_code=404,
                detail="Файл резюме не найден на сервере"
            )
        
        return {
            "success": True,
            "resume": {
                "id": current_resume.id,
                "original_filename": current_resume.original_filename,
                "file_size": current_resume.file_size,
                "mime_type": current_resume.mime_type,
                "uploaded_at": current_resume.uploaded_at.isoformat()
            }
        }
        
    except HTTPException:
        # Перебрасываем HTTP исключения как есть
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail="Ошибка при получении информации о резюме"
        )

async def download_resume(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
):
    """
    Скачивание текущего активного резюме пользователя
    """
    try:
        logger.info(f"Starting resume download for user {current_user.guid}")
        
        # Ищем активное резюме пользователя
        current_resume = db.query(UserFile).filter(
            UserFile.user_guid == current_user.guid,
            UserFile.file_type == 'resume',
            UserFile.is_active == True
        ).first()
        
        if not current_resume:
            logger.warning(f"No active resume found for user {current_user.guid}")
            raise HTTPException(
                status_code=404,
                detail="Резюме не найдено"
            )
        
        logger.info(f"Found resume record: {current_resume.id}, file_path: {current_resume.file_path}")
        
        # Проверяем, что файл существует на диске
        file_path = Path(current_resume.file_path)
        logger.info(f"Checking file existence at: {file_path}")
        
        if not file_path.exists():
            logger.error(f"Resume file not found on disk: {file_path}")
            # Если файл не существует, деактивируем запись в БД
            current_resume.is_active = False
            db.commit()
            raise HTTPException(
                status_code=404,
                detail="Файл резюме не найден на сервере"
            )
        
        # Определяем MIME-тип для правильных заголовков
        media_type = current_resume.mime_type if current_resume.mime_type else "application/octet-stream"
        logger.info(f"Preparing file download: {current_resume.original_filename}, media_type: {media_type}")
        
        # Возвращаем файл для скачивания
        return FileResponse(
            path=str(file_path),
            media_type=media_type,
            filename=current_resume.original_filename,
            headers={
                "Content-Disposition": f"attachment; filename=\"{current_resume.original_filename}\""
            }
        )
        
    except HTTPException:
        # Перебрасываем HTTP исключения как есть
        raise
    except Exception as e:
        logger.error(f"Exception in download_resume: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка при скачивании резюме: {str(e)}"
        )

async def delete_resume(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
):
    """
    Удаление текущего активного резюме пользователя
    """
    try:
        # Ищем активное резюме пользователя
        current_resume = db.query(UserFile).filter(
            UserFile.user_guid == current_user.guid,
            UserFile.file_type == 'resume',
            UserFile.is_active == True
        ).first()
        
        if not current_resume:
            raise HTTPException(
                status_code=404,
                detail="Резюме не найдено"
            )
        
        # Получаем путь к файлу
        file_path = Path(current_resume.file_path)
        
        # Деактивируем запись в БД
        current_resume.is_active = False
        db.commit()
        
        # Пытаемся удалить файл с диска
        file_deleted = False
        if file_path.exists():
            try:
                file_path.unlink()  # Удаляем файл
                file_deleted = True
            except OSError as e:
                # Файл не удалился, но запись в БД уже деактивирована
                # Логируем ошибку, но не прерываем операцию
                pass
        
        # Отправляем событие в Amplitude
        try:
            resume_deleted_event = ResumeDeletedEvent(
                user_id=str(current_user.guid),
                file_type=current_resume.mime_type,
                file_size=current_resume.file_size
            )
            await amplitude_service.track_event_schema(resume_deleted_event)
            logger.info(f"Resume deletion tracked in Amplitude for user {current_user.guid}")
        except Exception as e:
            logger.error(f"Failed to track resume deletion in Amplitude for user {current_user.guid}: {str(e)}")
        
        return {
            "success": True,
            "message": "Резюме успешно удалено",
            "details": {
                "database_record_deactivated": True,
                "file_deleted_from_disk": file_deleted,
                "file_existed": file_path.exists() if not file_deleted else True
            }
        }
        
    except HTTPException:
        # Перебрасываем HTTP исключения как есть
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Ошибка при удалении резюме"
        )

async def get_user_files(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_hybrid)
):
    """
    Получение списка всех файлов пользователя для фронтенда
    """
    try:
        logger.info(f"Getting files list for user {current_user.guid}")
        
        # Получаем все активные файлы пользователя
        user_files = db.query(UserFile).filter(
            UserFile.user_guid == current_user.guid,
            UserFile.is_active == True
        ).order_by(UserFile.uploaded_at.desc()).all()
        
        files_list = []
        for file_record in user_files:
            # Проверяем, что файл существует на диске
            file_path = Path(file_record.file_path)
            if not file_path.exists():
                # Если файл не существует, деактивируем запись в БД
                logger.warning(f"File not found on disk: {file_path}, deactivating record")
                file_record.is_active = False
                continue
            
            files_list.append({
                "id": file_record.id,
                "filename": file_record.original_filename,
                "file_type": file_record.file_type,
                "file_size": file_record.file_size,
                "mime_type": file_record.mime_type,
                "uploaded_at": file_record.uploaded_at.isoformat(),
                "is_resume": file_record.file_type == 'resume'
            })
        
        # Коммитим изменения (деактивация несуществующих файлов)
        db.commit()
        
        logger.info(f"Returning {len(files_list)} files for user {current_user.guid}")
        
        return {
            "success": True,
            "files": files_list,
            "total_count": len(files_list)
        }
        
    except Exception as e:
        logger.error(f"Error getting user files for user {current_user.guid}: {e}")
        raise HTTPException(
            status_code=500,
            detail="Ошибка при получении списка файлов"
        )
