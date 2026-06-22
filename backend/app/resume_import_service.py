# app/resume_import_service.py
import asyncio
import aiofiles
import aiohttp
import hashlib
import time
from pathlib import Path
from pdfminer.high_level import extract_text
from typing import Optional, Dict, Any
from sqlalchemy.orm import Session

from app.models import UserFile
import logging

logger = logging.getLogger(__name__)


class ResumeImportService:
    def __init__(self):
        self.upload_dir = Path("app/user_data/resumes")
        self.upload_dir.mkdir(parents=True, exist_ok=True)
    
    async def import_from_url(self, url: str, user_id: int, db: Session) -> Dict[str, Any]:
        """Импорт резюме по URL"""
        try:
            # Скачивание файла
            file_data = await self._download_file(url)
            
            # Определение типа файла
            file_extension = self._detect_file_type(file_data, url)
            
            # Сохранение файла
            file_path = await self._save_file(file_data, user_id, file_extension)
            
            # Создание записи UserFile
            user_file = UserFile(
                user_id=user_id,
                file_type='resume',
                original_filename=Path(url).name,
                stored_filename=file_path.name,
                file_path=str(file_path),
                file_size=len(file_data),
                mime_type=self._get_mime_type(file_extension),
                file_hash=hashlib.md5(file_data).hexdigest()
            )
            db.add(user_file)
            db.commit()
            db.refresh(user_file)
            
            # Парсинг содержимого
            parsed_data = await self._parse_file(file_path)
            
            return {
                "success": True,
                "file_id": user_file.id,
                "parsed_data": parsed_data
            }
            
        except Exception as e:
            logger.error(f"Error importing resume from URL {url}: {e}")
            return {"success": False, "error": str(e)}
    
    async def import_from_file(self, file_data: bytes, filename: str, user_id: int, db: Session) -> Dict[str, Any]:
        """Импорт резюме из загруженного файла"""
        try:
            # Валидация файла
            if not self._validate_file(file_data, filename):
                return {"success": False, "error": "Invalid file format or size"}
            
            # Определение расширения
            file_extension = Path(filename).suffix.lower()
            
            # Сохранение файла
            file_path = await self._save_file(file_data, user_id, file_extension)
            
            # Создание записи UserFile
            user_file = UserFile(
                user_id=user_id,
                file_type='resume',
                original_filename=filename,
                stored_filename=file_path.name,
                file_path=str(file_path),
                file_size=len(file_data),
                mime_type=self._get_mime_type(file_extension),
                file_hash=hashlib.md5(file_data).hexdigest()
            )
            db.add(user_file)
            db.commit()
            db.refresh(user_file)
            
            # Парсинг содержимого
            parsed_data = await self._parse_file(file_path)
            
            return {
                "success": True,
                "file_id": user_file.id,
                "parsed_data": parsed_data
            }
            
        except Exception as e:
            logger.error(f"Error importing resume file {filename}: {e}")
            return {"success": False, "error": str(e)}
    
    async def _download_file(self, url: str) -> bytes:
        """Скачивание файла по URL"""
        async with aiohttp.ClientSession() as session:
            async with session.get(url) as response:
                if response.status == 200:
                    return await response.read()
                else:
                    raise Exception(f"Failed to download file: HTTP {response.status}")
    
    async def _save_file(self, file_data: bytes, user_id: int, extension: str) -> Path:
        """Сохранение файла на диск"""
        filename = f"resume_{user_id}_{int(time.time())}{extension}"
        file_path = self.upload_dir / filename
        
        async with aiofiles.open(file_path, 'wb') as f:
            await f.write(file_data)
        
        return file_path
    
    async def _parse_file(self, file_path: Path) -> Dict[str, Any]:
        """Парсинг содержимого файла"""
        extension = file_path.suffix.lower()
        
        if extension == '.pdf':
            return await self._parse_pdf(file_path)
        elif extension in ['.doc', '.docx']:
            return await self._parse_docx(file_path)
        else:
            raise ValueError(f"Unsupported file type: {extension}")
    
    async def _parse_pdf(self, file_path: Path) -> Dict[str, Any]:
        """Парсинг PDF файла"""
        try:
            text = extract_text(str(file_path))
            return {"raw_text": text.strip(), "file_type": "pdf"}
        except Exception as e:
            logger.error(f"Error parsing PDF {file_path}: {e}")
            return {"raw_text": "", "file_type": "pdf", "error": str(e)}
    
    async def _parse_docx(self, file_path: Path) -> Dict[str, Any]:
        """Парсинг DOCX файла"""
        try:
            from docx import Document
            doc = Document(str(file_path))
            text = "\n".join([paragraph.text for paragraph in doc.paragraphs])
            return {"raw_text": text.strip(), "file_type": "docx"}
        except Exception as e:
            logger.error(f"Error parsing DOCX {file_path}: {e}")
            return {"raw_text": "", "file_type": "docx", "error": str(e)}
    
    def _validate_file(self, file_data: bytes, filename: str) -> bool:
        """Валидация файла"""
        # Проверка размера (максимум 10MB)
        if len(file_data) > 10 * 1024 * 1024:
            return False
        
        # Проверка расширения
        allowed_extensions = ['.pdf', '.doc', '.docx']
        if Path(filename).suffix.lower() not in allowed_extensions:
            return False
        
        return True
    
    def _detect_file_type(self, file_data: bytes, url: str) -> str:
        """Определение типа файла"""
        # По магическим байтам
        if file_data[:4] == b'%PDF':
            return '.pdf'
        elif file_data[:2] == b'PK':  # ZIP-based formats (DOCX)
            return '.docx'
        elif file_data[:8] == b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1':  # DOC
            return '.doc'
        
        # По URL
        return Path(url).suffix.lower() or '.pdf'
    
    def _get_mime_type(self, extension: str) -> str:
        """Получение MIME типа"""
        mime_types = {
            '.pdf': 'application/pdf',
            '.doc': 'application/msword',
            '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        }
        return mime_types.get(extension, 'application/octet-stream')
