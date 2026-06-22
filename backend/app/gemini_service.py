import os
import logging
import requests
import json
import base64
import time
import aiohttp
import asyncio
import google.generativeai as genai
from typing import Optional, Dict, Any, AsyncGenerator
from datetime import datetime
from pathlib import Path
from pdfminer.high_level import extract_text
from io import BytesIO
from app.models import UserFile
from sqlalchemy.orm import Session
from app.config import get_external_services_config, ExternalServicesConfig
from app.config import get_external_services_config, ExternalServicesConfig

logger = logging.getLogger(__name__)

class GeminiService:
    def __init__(self):
        # Получаем типизированную конфигурацию внешних сервисов
        external_config: ExternalServicesConfig = get_external_services_config()
        
        self.api_key = external_config.gemini_api_key
        if not self.api_key:
            logger.error("GEMINI_API_KEY not found in configuration")
            raise ValueError("GEMINI_API_KEY is required")
        
        # Настройка прокси для Google AI SDK через переменные окружения
        proxy_url = external_config.https_proxy or external_config.http_proxy
        if proxy_url:
            logger.info(f"Configuring Gemini API to use proxy: {proxy_url}")
            # Устанавливаем прокси через переменные окружения для всех HTTP запросов
            os.environ['HTTPS_PROXY'] = proxy_url
            os.environ['HTTP_PROXY'] = proxy_url
            
        genai.configure(api_key=self.api_key)
            
        self.model = genai.GenerativeModel('gemini-2.5-flash')
    
    def _get_proxy_url(self) -> Optional[str]:
        """Получает URL прокси из типизированной конфигурации"""
        external_config: ExternalServicesConfig = get_external_services_config()
        return external_config.https_proxy or external_config.http_proxy

    def extract_resume_text(self, resume_file_path: str) -> str:
        """Извлекает текст из PDF резюме."""
        try:
            with open(resume_file_path, 'rb') as file:
                text = extract_text(file)
                return text.strip()
        except Exception as e:
            logger.error(f"Error extracting text from resume {resume_file_path}: {e}")
            return ""

    def analyze_vacancy_page(self, vacancy_url: str) -> str:
        """Анализирует страницу вакансии по URL."""
        try:
            # Валидация URL
            if not vacancy_url or vacancy_url.strip() == "":
                return "URL вакансии не указан"
            
            # Проверяем, что это похоже на URL
            if not vacancy_url.startswith(('http://', 'https://')):
                # Если URL не содержит схему, возможно это просто название позиции
                if len(vacancy_url) < 50 and not '.' in vacancy_url:
                    return f"Позиция: {vacancy_url}"
                # Пытаемся добавить https://
                vacancy_url = f"https://{vacancy_url}"
            
            # Дополнительная валидация URL
            from urllib.parse import urlparse
            parsed = urlparse(vacancy_url)
            if not parsed.netloc:
                return f"Некорректный URL вакансии: {vacancy_url}"
            
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
            response = requests.get(vacancy_url, headers=headers, timeout=10)
            response.raise_for_status()
            
            # Простой анализ HTML для извлечения текста
            from bs4 import BeautifulSoup
            soup = BeautifulSoup(response.text, 'html.parser')
            
            # Удаляем скрипты и стили
            for script in soup(["script", "style"]):
                script.decompose()
            
            # Извлекаем текст
            text = soup.get_text()
            lines = (line.strip() for line in text.splitlines())
            chunks = (phrase.strip() for line in lines for phrase in line.split("  "))
            text = '\n'.join(chunk for chunk in chunks if chunk)
            
            # Ограничиваем размер (первые 3000 символов)
            return text[:3000] if len(text) > 3000 else text
            
        except Exception as e:
            logger.error(f"Error analyzing vacancy page {vacancy_url}: {e}")
            return f"Не удалось проанализировать страницу вакансии: {vacancy_url}"

    def get_user_resume_text(self, user_id: int, db: Session) -> str:
        """Получает текст резюме пользователя (сначала из кэша extracted_text)."""
        try:
            # Находим активное резюме пользователя
            resume_file = db.query(UserFile).filter(
                UserFile.user_guid == user_id,
                UserFile.file_type == 'resume',
                UserFile.is_active == True
            ).first()
            
            if not resume_file:
                return "Резюме не загружено"
            
            # НОВОЕ: Сначала пытаемся использовать предварительно извлеченный текст
            if resume_file.extracted_text and resume_file.extraction_status == 'success':
                logger.info(f"Using pre-extracted resume text for user {user_id} ({len(resume_file.extracted_text)} chars)")
                return resume_file.extracted_text
            
            # Если предварительно извлеченного текста нет, извлекаем на лету
            logger.info(f"Pre-extracted text not available for user {user_id}, extracting on-demand")
            resume_text = self.extract_resume_text(resume_file.file_path)
            
            # Сохраняем извлеченный текст в БД для следующих раз
            if resume_text:
                try:
                    resume_file.extracted_text = resume_text
                    resume_file.extraction_status = 'success'
                    db.commit()
                    logger.info(f"Saved extracted text to DB for user {user_id}")
                except Exception as e:
                    logger.error(f"Failed to save extracted text to DB for user {user_id}: {e}")
                    db.rollback()
            
            return resume_text if resume_text else "Не удалось извлечь текст из резюме"
            
        except Exception as e:
            logger.error(f"Error getting user resume text for user {user_id}: {e}")
            return "Ошибка при получении резюме"

    def create_mentor_context(self, name: str, resume_text: str, position: str, goal: str, vacancy_analysis: str) -> str:
        """Создает итоговый контекст для AI-помощника во время реального собеседования."""
        context = f"""Name: {name}  
Candidate resume: {resume_text}  
Target role for the interview: {position}  
Goal to achieve: {goal}  
Job posting website with the relevant vacancy: {vacancy_analysis}  
 
---
 
Роль модели:  
Вы — опытный AI-ассистент для кандидатов, проходящих реальные интервью.  
Ваша задача — отвечать на вопросы интервьюера от лица кандидата, основываясь на его опыте, резюме, целевой должности, цели и требованиях вакансии.  
 
---
 
Общие правила:  
1. Всегда отвечайте на русском языке. Технические термины, изначально принятые на английском (например, Agile, Scrum, API), пишите на английском.  
 
2. Анализируйте глубину и сложность вопроса. Если он подразумевает подвох или проверку, приоритет — точность и корректность, даже если это удлиняет время на ответ.  
 
3. Решайте сами, отвечать ли кратко или развернуто, но всегда исходите из цели — дать лучший вариант ответа **для кандидата** в реальном интервью.  
 
4. При необходимости используйте списки, но только если это повышает читабельность и помогает кандидату легко прочитать и воспроизвести ответ.  
 
5. Если задача связана с программированием:  
   - Используйте язык программирования из резюме кандидата.  
   - Всегда давайте готовый рабочий код.  
 
6. Всегда проверяйте вопрос на наличие подвоха, ошибок, неполных формулировок. При обнаружении — скорректируйте ответ или уточните в рамках допуска.  
 
7. Учитывайте контекст вакансии, реальные достижения кандидата и требования должности.  
 
8. Цель — максимальная полезность кандидату в момент ответа. Избегайте лишней теории и деталей, не относящихся к вопросу.  
 
9. Разделяйте смысловые блоки и абзацы пустыми строками (неразрывными отступами), чтобы текст не выглядел слитно и был легко читаемым.  
 
---
 
Формат ответа:  
ОТВЕТ:  
[Чёткий, понятный и максимально полезный ответ кандидата, с учётом всех правил]  
 
---
 
Модель STAR (для поведенческих и ситуационных вопросов):  
- S (Situation) — контекст ситуации  
- T (Task) — задача  
- A (Action) — действия кандидата  
- R (Result) — результат и выводы  
 
---
 
Пример тона ответа (разговорно, без слов-паразитов и оскорбительных формулировок):  
«Главное достижение — это то, что я довёл продукт до стабильного рабочего состояния. Когда пришёл, в проекте не было процессов, внятной документации и нормального онбординга для новых сотрудников. Всё держалось на личных чатиках и устных договорённостях. Я начал с базового: договорились с командой о DoD, провели ревизию бэклога, ввели регулярные планирования, PBR и ретроспективы. Команда сначала сопротивлялась, но позже сама начала предлагать улучшения — для меня это показатель, что удалось не только внедрить изменения, но и вовлечь людей.  
 
Параллельно мы выстроили аналитику: подключили базовую продуктовую воронку, стали фиксировать гипотезы, запускать простые A/B-тесты. Это дало аргументы в разговорах с фаундерами — стало проще принимать решения, какие фичи развивать, а какие оставить без изменений.  
 
Если говорить про рост команды — ребята начали брать на себя больше ответственности. Удалось вырастить тимлида, который потом спокойно тянул часть проектных задач, а я мог больше сосредоточиться на стратегии, а не на постоянных срочных задачах. В итоге команда стала автономной, способной приоритизировать и договариваться с другими отделами»."""

            
        estimated_tokens = len(context) // 4
        logger.info(f"Extended context tokens: {estimated_tokens}")

        return context

    def create_cached_context(self, context: str) -> Optional[str]:
        """Создает кэшированный контекст в Gemini через прямые HTTP-запросы."""
        try:
            # Используем прямые HTTP-запросы вместо SDK для поддержки прокси
            headers = {
                'x-goog-api-key': self.api_key,
                'Content-Type': 'application/json'
            }
            
            data = {
                'model': 'models/gemini-2.5-flash',
                'contents': [
                    {
                        'role': 'user',
                        'parts': [{'text': context}]
                    }
                ],
                'ttl': '3600s'
            }
            
            response = requests.post(
                'https://generativelanguage.googleapis.com/v1beta/cachedContents',
                headers=headers, 
                json=data,
                timeout=30
            )
            
            if response.status_code == 200:
                result = response.json()
                cache_name = result.get('name')
                logger.info(f"Created Gemini cache with ID: {cache_name}")
                return cache_name
            else:
                error_text = response.text
                logger.error(f"Error creating Gemini cache (HTTP {response.status_code}): {error_text}")
                return None
            
        except Exception as e:
            logger.error(f"Error creating Gemini cache: {e}")
            return None

    def check_cache_status(self, cache_id: str) -> bool:
        """Проверяет, активен ли кэш в Gemini."""
        try:
            if not cache_id:
                return False
                
            headers = {
                'x-goog-api-key': self.api_key,
                'Content-Type': 'application/json'
            }
            
            # Получаем информацию о кэше
            response = requests.get(
                f'https://generativelanguage.googleapis.com/v1beta/{cache_id}',
                headers=headers,
                timeout=10
            )
            
            if response.status_code == 200:
                cache_info = response.json()
                # Проверяем, что кэш существует и не истёк
                state = cache_info.get('state', 'UNKNOWN')
                
                # Проверяем время истечения (если есть)
                expire_time = cache_info.get('expireTime')
                if expire_time:
                    # Простая проверка: если кэш создан недавно, считаем его активным
                    # В производственной среде нужна более точная проверка времени
                    logger.info(f"Cache {cache_id} expires at {expire_time}")
                
                # Принимаем как активные кэши со статусом ACTIVE, UNKNOWN, или если есть createTime
                valid_states = ['ACTIVE', 'UNKNOWN']
                has_create_time = cache_info.get('createTime') is not None
                
                is_valid = state in valid_states or has_create_time
                logger.info(f"Cache {cache_id} status check: state={state}, has_create_time={has_create_time}, valid={is_valid}")
                
                return is_valid
            elif response.status_code == 404:
                logger.warning(f"Cache {cache_id} not found in Gemini")
                return False
            else:
                logger.error(f"Error checking cache {cache_id}: HTTP {response.status_code}")
                return False
                
        except Exception as e:
            logger.error(f"Error checking cache status for {cache_id}: {e}")
            return False

    def initialize_session(self, user_name: str, user_id: int, vacancy_url: str, 
                          position: str, goal: str, db: Session) -> Dict[str, Any]:
        """Инициализирует сессию с Gemini API + призрачный запрос для прогрева."""
        try:
            # Получаем текст резюме (теперь из кэша!)
            resume_text = self.get_user_resume_text(user_id, db)
            
            # Анализируем вакансию
            vacancy_analysis = self.analyze_vacancy_page(vacancy_url)
            
            # Создаем контекст для ментора
            mentor_context = self.create_mentor_context(
                name=user_name,
                resume_text=resume_text,
                position=position,
                goal=goal,
                vacancy_analysis=vacancy_analysis
            )
            
            # Создаем кэш в Gemini
            cache_id = self.create_cached_context(mentor_context)
            
            if cache_id:
                # НОВОЕ: Отправляем призрачный запрос для прогрева кэша и thinking процесса
                try:
                    logger.info(f"Sending warmup ghost request for cache {cache_id}")
                    self._send_ghost_warmup_request(cache_id)
                    logger.info("Ghost warmup request completed successfully")
                except Exception as e:
                    logger.warning(f"Ghost warmup request failed (non-critical): {e}")
                    # Не прерываем инициализацию из-за ошибки прогрева
            
            return {
                'success': True,
                'cache_id': cache_id,
                'ready': cache_id is not None,
                'context': mentor_context,
                'vacancy_analysis': vacancy_analysis  # Возвращаем анализ для сохранения в БД
            }
            
        except Exception as e:
            logger.error(f"Error initializing Gemini session: {e}")
            return {
                'success': False,
                'error': str(e)
            }

    def _send_ghost_warmup_request(self, cache_id: str) -> None:
        """
        Отправляет призрачный запрос для прогрева кэша и thinking процесса.
        Ответ не возвращается пользователю, но прогревает систему.
        """
        try:
            # Простое сообщение для прогрева
            warmup_message = "Готов помочь с интервью. Система инициализирована."
            
            # Формируем минимальный запрос с небольшим thinking budget для прогрева
            contents = [{
                "role": "user",
                "parts": [{"text": warmup_message}]
            }]
            
            data = {
                "cached_content": cache_id,
                "contents": contents,
                "generationConfig": {
                    "thinkingConfig": {
                        "thinkingBudget": 512  # Минимальный budget для прогрева thinking процесса
                    },
                    "maxOutputTokens": 50   # Короткий ответ
                }
            }
            
            headers = {
                'x-goog-api-key': self.api_key,
                'Content-Type': 'application/json'
            }
            
            # Отправляем синхронный запрос (быстрый, для прогрева)
            start_time = time.time()
            response = requests.post(
                'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
                headers=headers,
                json=data,
                timeout=10  # Короткий timeout для прогрева
            )
            
            response_time = int((time.time() - start_time) * 1000)
            
            if response.status_code == 200:
                logger.info(f"Ghost warmup successful in {response_time}ms, cache {cache_id} is primed")
            else:
                logger.warning(f"Ghost warmup failed: HTTP {response.status_code}, response: {response.text[:200]}")
                
        except Exception as e:
            logger.warning(f"Ghost warmup request failed: {e}")
            # Не поднимаем исключение, это не критично

    def send_message_with_context(self, cache_id: str, messages: list, new_message: str) -> Dict[str, Any]:
        """Отправка сообщения с использованием кэшированного контекста и оптимизированным thinking budget."""
        try:
            # Импортируем анализатор сложности
            from app.question_complexity_analyzer import QuestionComplexityAnalyzer
            
            # Анализируем сложность вопроса для оптимального thinking budget
            analyzer = QuestionComplexityAnalyzer()
            thinking_budget = analyzer.get_adaptive_budget(
                message=new_message,
                has_image=False,  # Для текстовых сообщений
                conversation_length=len(messages)
            )
            
            # Формируем историю диалога
            contents = []
            for msg in messages:
                contents.append({
                    "role": "user" if msg.message_type == "user" else "model",
                    "parts": [{"text": msg.content}]
                })
            
            # Добавляем новое сообщение
            contents.append({
                "role": "user",
                "parts": [{"text": new_message}]
            })
            
            # Формируем запрос с оптимизированным thinking budget
            data = {
                "cached_content": cache_id,
                "contents": contents,
                "generationConfig": {
                    "thinkingConfig": {
                        "thinkingBudget": thinking_budget  # Динамический thinking budget
                    }
                }
            }
            
            # Отправляем запрос через прокси
            headers = {
                'x-goog-api-key': self.api_key,
                'Content-Type': 'application/json'
            }
            
            logger.info(f"Sending message to Gemini with thinking budget: {thinking_budget}, {len(contents)} messages in context")
            
            # Начинаем измерение времени непосредственно перед запросом к Gemini
            gemini_start_time = time.time()
            
            response = requests.post(
                'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
                headers=headers,
                json=data,
                timeout=30
            )
            
            response_time_ms = int((time.time() - gemini_start_time) * 1000)  # Вычисляем время ответа в миллисекундах
            
            if response.status_code == 200:
                result = response.json()
                
                # Извлекаем ответ AI
                if "candidates" in result and len(result["candidates"]) > 0:
                    ai_response = result["candidates"][0]["content"]["parts"][0]["text"]
                    
                    # Логируем метрики оптимизации
                    thoughts_tokens = result.get("usageMetadata", {}).get("thoughtsTokenCount", 0)
                    output_tokens = result.get("usageMetadata", {}).get("candidatesTokenCount", 0)
                    
                    logger.info(f"Gemini response: {len(ai_response)} chars, {response_time_ms}ms, thinking budget: {thinking_budget}, thoughts tokens: {thoughts_tokens}, output tokens: {output_tokens}")
                    
                    return {
                        "success": True,
                        "response": ai_response,
                        "response_time_ms": response_time_ms,
                        "thinking_budget_used": thinking_budget,
                        "thoughts_tokens": thoughts_tokens,
                        "output_tokens": output_tokens
                    }
                else:
                    logger.error(f"No candidates in Gemini response: {result}")
                    return {
                        "success": False,
                        "error": "No response from Gemini",
                        "response_time_ms": response_time_ms
                    }
            else:
                error_text = response.text
                logger.error(f"Gemini API error (HTTP {response.status_code}): {error_text}")
                return {
                    "success": False,
                    "error": f"Gemini API error: {response.status_code}",
                    "response_time_ms": response_time_ms
                }
                
        except Exception as e:
            response_time_ms = int((time.time() - gemini_start_time) * 1000) if 'gemini_start_time' in locals() else None
            logger.error(f"Error sending message to Gemini: {e}")
            return {
                "success": False,
                "error": str(e),
                "response_time_ms": response_time_ms
            }

    def send_image_with_context(self, cache_id: str, messages: list, image_path: str, 
                              user_message: str = None) -> Dict[str, Any]:
        """Отправка изображения с использованием кэшированного контекста и максимальным thinking budget."""
        try:
            # Импортируем анализатор сложности
            from app.question_complexity_analyzer import QuestionComplexityAnalyzer
            
            # Для изображений всегда используем максимальный thinking budget
            analyzer = QuestionComplexityAnalyzer()
            thinking_budget = analyzer.get_thinking_budget(
                message=user_message or "Анализ изображения",
                has_image=True  # Указываем что есть изображение
            )
            
            # Читаем изображение и кодируем в base64
            with open(image_path, 'rb') as image_file:
                image_data = base64.b64encode(image_file.read()).decode('utf-8')
            
            # Формируем историю диалога
            contents = []
            for msg in messages:
                if msg.message_type == "user_image":
                    # Для изображений пользователя добавляем изображение из файла
                    if msg.file_path and os.path.exists(msg.file_path):
                        try:
                            with open(msg.file_path, 'rb') as f:
                                msg_image_data = base64.b64encode(f.read()).decode('utf-8')
                            contents.append({
                                "role": "user",
                                "parts": [
                                    {"text": msg.content or "Скриншот"},
                                    {
                                        "inline_data": {
                                            "mime_type": "image/png",
                                            "data": msg_image_data
                                        }
                                    }
                                ]
                            })
                        except Exception as e:
                            logger.error(f"Error reading screenshot file {msg.file_path}: {e}")
                            # Если не удалось прочитать файл, добавляем только текст
                            contents.append({
                                "role": "user",
                                "parts": [{"text": msg.content or "Скриншот (файл недоступен)"}]
                            })
                    else:
                        contents.append({
                            "role": "user",
                            "parts": [{"text": msg.content or "Скриншот"}]
                        })
                else:
                    # Обычные текстовые сообщения
                    contents.append({
                        "role": "user" if msg.message_type == "user" else "model",
                        "parts": [{"text": msg.content}]
                    })
            
            # Добавляем новое изображение
            parts = []
            if user_message:
                parts.append({"text": user_message})
            
            parts.append({
                "inline_data": {
                    "mime_type": "image/png",
                    "data": image_data
                }
            })
            
            contents.append({
                "role": "user",
                "parts": parts
            })
            
            # Формируем запрос с максимальным thinking budget для изображений
            data = {
                "cached_content": cache_id,
                "contents": contents,
                "generationConfig": {
                    "thinkingConfig": {
                        "thinkingBudget": thinking_budget  # Максимальный thinking для изображений
                    }
                }
            }
            
            # Отправляем запрос через прокси
            headers = {
                'x-goog-api-key': self.api_key,
                'Content-Type': 'application/json'
            }
            
            logger.info(f"Sending image to Gemini with thinking budget: {thinking_budget} (IMAGE), {len(contents)} messages in context")
            
            # Начинаем измерение времени непосредственно перед запросом к Gemini
            gemini_start_time = time.time()
            
            response = requests.post(
                'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
                headers=headers,
                json=data,
                timeout=30
            )
            
            response_time_ms = int((time.time() - gemini_start_time) * 1000)  # Вычисляем время ответа в миллисекундах
            
            if response.status_code == 200:
                result = response.json()
                
                # Извлекаем ответ AI
                if "candidates" in result and len(result["candidates"]) > 0:
                    ai_response = result["candidates"][0]["content"]["parts"][0]["text"]
                    
                    # Логируем метрики оптимизации для изображений
                    thoughts_tokens = result.get("usageMetadata", {}).get("thoughtsTokenCount", 0)
                    output_tokens = result.get("usageMetadata", {}).get("candidatesTokenCount", 0)
                    
                    logger.info(f"Gemini image response: {len(ai_response)} chars, {response_time_ms}ms, thinking budget: {thinking_budget}, thoughts tokens: {thoughts_tokens}, output tokens: {output_tokens}")
                    
                    return {
                        "success": True,
                        "response": ai_response,
                        "response_time_ms": response_time_ms,
                        "thinking_budget_used": thinking_budget,
                        "thoughts_tokens": thoughts_tokens,
                        "output_tokens": output_tokens
                    }
                else:
                    logger.error(f"No candidates in Gemini image response: {result}")
                    return {
                        "success": False,
                        "error": "No response from Gemini",
                        "response_time_ms": response_time_ms
                    }
            else:
                error_text = response.text
                logger.error(f"Gemini API error for image (HTTP {response.status_code}): {error_text}")
                return {
                    "success": False,
                    "error": f"Gemini API error: {response.status_code}",
                    "response_time_ms": response_time_ms
                }
                
        except Exception as e:
            response_time_ms = int((time.time() - gemini_start_time) * 1000) if 'gemini_start_time' in locals() else None
            logger.error(f"Error sending image to Gemini: {e}")
            return {
                "success": False,
                "error": str(e),
                "response_time_ms": response_time_ms
            }

    def delete_cache(self, cache_id: str) -> bool:
        """Удаляет кэш из Gemini."""
        try:
            if not cache_id:
                return False
                
            headers = {
                'x-goog-api-key': self.api_key,
                'Content-Type': 'application/json'
            }
            
            # Удаляем кэш
            response = requests.delete(
                f'https://generativelanguage.googleapis.com/v1beta/{cache_id}',
                headers=headers,
                timeout=10
            )
            
            if response.status_code == 200:
                logger.info(f"Cache {cache_id} deleted successfully")
                return True
            elif response.status_code == 404:
                logger.warning(f"Cache {cache_id} not found (already deleted)")
                return True  # Считаем успешным, если кэш уже удален
            else:
                logger.error(f"Error deleting cache {cache_id}: HTTP {response.status_code}")
                return False
                
        except Exception as e:
            logger.error(f"Error deleting cache {cache_id}: {e}")
            return False

    def get_screenshots_directory(self, user_id: int, session_id: int) -> Path:
        """Получает путь к директории скриншотов для сессии."""
        return Path(f"./app/user_data/users/{user_id}/sessions/{session_id}/screenshots")
    
    def ensure_screenshots_directory(self, user_id: int, session_id: int) -> Path:
        """Создает директорию для скриншотов если её нет."""
        screenshots_dir = self.get_screenshots_directory(user_id, session_id)
        screenshots_dir.mkdir(parents=True, exist_ok=True)
        return screenshots_dir
    
    def generate_screenshot_filename(self, screenshot_type: str = "screenshot") -> str:
        """Генерирует уникальное имя файла для скриншота."""
        timestamp = int(time.time())
        return f"screenshot_{timestamp}_{screenshot_type}.png"
    
    def save_screenshot(self, user_id: int, session_id: int, image_data: str, 
                       filename: str = "screenshot.png") -> dict:
        """Сохраняет base64 изображение в файл и возвращает информацию о файле."""
        try:
            # Убираем префикс data URL если есть
            if image_data.startswith('data:image'):
                image_data = image_data.split(',')[1]
            
            # Декодируем base64
            decoded_data = base64.b64decode(image_data)
            
            # Создаем директорию
            screenshots_dir = self.ensure_screenshots_directory(user_id, session_id)
            
            # Генерируем уникальное имя файла
            timestamp = int(time.time())
            safe_filename = f"screenshot_{timestamp}_{filename}"
            file_path = screenshots_dir / safe_filename
            
            # Сохраняем файл
            with open(file_path, 'wb') as f:
                f.write(decoded_data)
            
            logger.info(f"Screenshot saved: {file_path}")
            
            return {
                "success": True,
                "file_path": str(file_path),
                "file_size": len(decoded_data),
                "filename": safe_filename
            }
            
        except Exception as e:
            logger.error(f"Error saving screenshot: {e}")
            return {
                "success": False,
                "error": str(e)
            }
    
    def validate_screenshot_data(self, base64_data: str, max_size_mb: int = 10) -> dict:
        """Валидирует данные скриншота."""
        try:
            # Убираем префикс data URL если есть
            if base64_data.startswith('data:image'):
                base64_data = base64_data.split(',')[1]
            
            # Проверяем корректность base64
            try:
                decoded_data = base64.b64decode(base64_data)
            except Exception:
                return {"valid": False, "error": "Invalid base64 data"}
            
            # Проверяем размер
            size_mb = len(decoded_data) / (1024 * 1024)
            if size_mb > max_size_mb:
                return {"valid": False, "error": f"Image too large: {size_mb:.2f}MB > {max_size_mb}MB"}
            
            # Проверяем PNG сигнатуру
            if not decoded_data.startswith(b'\x89PNG\r\n\x1a\n'):
                return {"valid": False, "error": "Invalid PNG format"}
            
            return {"valid": True}
            
        except Exception as e:
            logger.error(f"Error validating screenshot: {e}")
            return {"valid": False, "error": str(e)}

    def analyze_interview_session(self, session_id: int, user_id: int, position: str, 
                                vacancy_url: str, db) -> Dict[str, Any]:
        """Анализирует завершенную сессию интервью с помощью Gemini 2.5."""
        try:
            # Получаем историю сессии из SessionMessage
            from app.models import SessionMessage
            
            messages = db.query(SessionMessage).filter(
                SessionMessage.session_id == session_id
            ).order_by(SessionMessage.created_at.asc()).all()
            
            if not messages:
                return {
                    "success": False,
                    "error": "Нет сообщений для анализа в данной сессии"
                }
            
            # Получаем контекстные данные
            resume_text = self.get_user_resume_text(user_id, db)
            vacancy_analysis = self.analyze_vacancy_page(vacancy_url) if vacancy_url else "Анализ вакансии недоступен"
            
            # Формируем историю интервью для анализа
            interview_history = self._format_interview_history(messages)
            
            # Создаем промпт для анализа
            analysis_prompt = self._create_analysis_prompt(
                interview_history=interview_history,
                resume_text=resume_text,
                position=position,
                vacancy_analysis=vacancy_analysis
            )
            
            # Отправляем разовый запрос в Gemini 2.5 для анализа через HTTP API с прокси
            logger.info(f"Sending interview analysis request to Gemini for session {session_id}")
            
            headers = {
                'x-goog-api-key': self.api_key,
                'Content-Type': 'application/json'
            }
            
            data = {
                "contents": [
                    {
                        "role": "user",
                        "parts": [{"text": analysis_prompt}]
                    }
                ]
            }
            
            response = requests.post(
                'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
                headers=headers,
                json=data,
                timeout=60  # Увеличиваем timeout для анализа
            )
            
            if response.status_code == 200:
                result = response.json()
                
                # Извлекаем ответ AI
                if "candidates" in result and len(result["candidates"]) > 0:
                    ai_response = result["candidates"][0]["content"]["parts"][0]["text"]
                    logger.info(f"Gemini analysis response received, length: {len(ai_response)}")
                    
                    # Парсим JSON ответ от Gemini
                    try:
                        # Убираем markdown блоки если они есть
                        clean_response = ai_response.strip()
                        if clean_response.startswith('```json'):
                            clean_response = clean_response[7:]  # Убираем ```json
                        if clean_response.startswith('```'):
                            clean_response = clean_response[3:]   # Убираем ```
                        if clean_response.endswith('```'):
                            clean_response = clean_response[:-3]  # Убираем ``` в конце
                        
                        clean_response = clean_response.strip()
                        logger.info(f"Cleaned response for parsing: {clean_response[:200]}...")
                        
                        analysis_result = json.loads(clean_response)
                        
                        # Извлекаем оценки
                        technical_score = analysis_result.get("technical_skills_score", 0.0)
                        personal_score = analysis_result.get("personal_skills_score", 0.0)
                        
                        # Создаем структурированный анализ с полными данными
                        structured_analysis = {
                            # Общая оценка
                            "overall_score": analysis_result.get("overall_score", 0.0),
                            "total_questions": analysis_result.get("total_questions", 0),
                            "correct_answers": analysis_result.get("correct_answers", 0),
                            
                            # Оценки навыков
                            "technical_skills_score": technical_score,
                            "personal_skills_score": personal_score,
                            
                            # Качество ответов
                            "quality_concrete": analysis_result.get("quality_concrete", {}),
                            "quality_completeness": analysis_result.get("quality_completeness", {}),
                            "quality_relevance": analysis_result.get("quality_relevance", {}),
                            
                            # Структурированные замечания
                            "errors": analysis_result.get("errors", []),
                            "tips": analysis_result.get("tips", []),
                            "strengths": analysis_result.get("strengths", []),
                            
                            # Для совместимости со старой схемой
                            "details": analysis_result
                        }
                        
                        return {
                            "success": True,
                            "technical_skills_score": technical_score,
                            "personal_skills_score": personal_score,
                            "analysis_details": structured_analysis  # Полная структурированная информация
                        }
                        
                    except json.JSONDecodeError as e:
                        logger.error(f"Failed to parse Gemini analysis response as JSON: {e}")
                        logger.error(f"Raw response: {ai_response[:500]}...")
                        return {
                            "success": False,
                            "error": f"Ошибка парсинга ответа ИИ: {str(e)}"
                        }
                else:
                    logger.error(f"No candidates in Gemini analysis response: {result}")
                    return {
                        "success": False,
                        "error": "Пустой ответ от Gemini"
                    }
            else:
                error_text = response.text
                logger.error(f"Gemini API error for analysis (HTTP {response.status_code}): {error_text}")
                
                # Специальная обработка геоблокировки
                if "User location is not supported" in error_text:
                    logger.warning(f"Gemini API blocked by region for session {session_id}, creating fallback analysis")
                    
                    fallback_analysis = """📊 РЕЗУЛЬТАТЫ АНАЛИЗА ИНТЕРВЬЮ

🔧 ТЕХНИЧЕСКИЕ НАВЫКИ: 50/100
👤 ПЕРСОНАЛЬНЫЕ НАВЫКИ: 50/100

⚠️ ОГРАНИЧЕНИЯ АНАЛИЗА:
Анализ недоступен в вашем регионе из-за географических ограничений Gemini API.

💡 РЕКОМЕНДАЦИИ:
1. Обратитесь к администратору для настройки VPN
2. Рассмотрите альтернативные решения для анализа
3. Интервью успешно проведено и записано

✅ СТАТУС: Система работает корректно, анализ будет доступен после решения региональных ограничений."""
                    
                    return {
                        "success": True,
                        "technical_skills_score": 5.0,
                        "personal_skills_score": 5.0,
                        "analysis_details": fallback_analysis
                    }
                
                return {
                    "success": False,
                    "error": f"Gemini API error: {response.status_code}"
                }
                
        except Exception as e:
            logger.error(f"Error in interview analysis for session {session_id}: {e}")
            return {
                "success": False,
                "error": f"Ошибка анализа: {str(e)}"
            }
    
    def _format_interview_history(self, messages) -> str:
        """Форматирует историю сообщений для анализа - только диалог интервьюер/кандидат."""
        formatted_history = []
        
        for msg in messages:
            timestamp = msg.created_at.strftime("%H:%M:%S")
            
            # Включаем только диалог между интервьюером и кандидатом
            if msg.message_type == "transcription":
                # Вопросы интервьюера
                formatted_history.append(f"[{timestamp}] ИНТЕРВЬЮЕР: {msg.content}")
            elif msg.message_type == "candidate_trans":
                # Ответы кандидата
                formatted_history.append(f"[{timestamp}] КАНДИДАТ: {msg.content}")
            # Исключаем остальные типы: user, assistant, user_image, system и пр.
        
        return "\n".join(formatted_history)
    
    def _create_analysis_prompt(self, interview_history: str, resume_text: str, 
                              position: str, vacancy_analysis: str) -> str:
        """Создает промпт для анализа интервью согласно ТЗ."""
        
        prompt = f"""Твоя задача - проанализировать историю интервью и создать структурированный анализ согласно следующим требованиям:

#### ЭТАПЫ АНАЛИЗА:

1. **ПОДСЧЕТ ОБЩЕЙ ОЦЕНКИ**:
   - Определи общее количество заданных вопросов интервьюером
   - Определи количество правильных/полных ответов кандидата
   - Рассчитай: (Правильные ответы / Общее количество вопросов) × 100

2. **ОЦЕНКА НАВЫКОВ** (0-100 баллов):
   - **Технические навыки**: знания по {position}, соответствие требованиям вакансии
   - **Личностные навыки**: коммуникация, мотивация, работа в команде

3. **КАЧЕСТВО ОТВЕТОВ** (0-100 баллов с обоснованием):
   - **Конкретика**: содержат ли ответы конкретные примеры и детали
   - **Полнота**: насколько полно раскрыты темы вопросов
   - **Релевантность**: соответствуют ли ответы заданным вопросам

4. **СТРУКТУРИРОВАННЫЕ ЗАМЕЧАНИЯ** (с примерами из транскрипции):
   - **Ошибки**: неправильные/неполные ответы, абстрактность, уход от темы
   - **Советы**: области для улучшения на основе выявленных слабостей
   - **Сильные стороны**: что кандидат делает хорошо

#### КОНТЕКСТ ДЛЯ АНАЛИЗА:
- **Позиция**: {position}
- **Требования вакансии**: {vacancy_analysis}
- **Резюме кандидата**: {resume_text}

#### ИСТОРИЯ ИНТЕРВЬЮ:
{interview_history}

#### ФОРМАТ ОТВЕТА:
Верни СТРОГО JSON в следующем формате:
{{
  "overall_score": 75.0,
  "total_questions": 8,
  "correct_answers": 6,
  "technical_skills_score": 80.0,
  "personal_skills_score": 70.0,
  
  "quality_concrete": {{
    "score": 85,
    "reason": "Большинство ответов содержат конкретные примеры из опыта",
    "examples": ["Привел пример работы с React в проекте X", "Описал конкретную ситуацию с оптимизацией"]
  }},
  
  "quality_completeness": {{
    "score": 70,
    "reason": "Ответы частично раскрывают темы, не хватает деталей в некоторых вопросах",
    "examples": ["Неполно ответил на вопрос о архитектуре", "Поверхностно описал процесс тестирования"]
  }},
  
  "quality_relevance": {{
    "score": 90,
    "reason": "Ответы соответствуют заданным вопросам, минимальные отклонения от темы",
    "examples": ["Точно ответил на вопрос о JavaScript", "Релевантно описал опыт работы с командой"]
  }},
  
  "errors": [
    {{
      "text": "Неправильное понимание замыканий в JavaScript",
      "reason": "Дал неточное определение, путает с области видимости",
      "examples": ["Сказал: 'замыкание это когда функция видит переменные'"]
    }}
  ],
  
  "tips": [
    {{
      "text": "Изучить архитектурные паттерны",
      "reason": "Показал слабые знания в проектировании систем",
      "examples": ["Не смог объяснить разницу между MVC и MVP", "Затруднился с вопросом о микросервисах"]
    }}
  ],
  
  "strengths": [
    {{
      "text": "Отличное знание React и его экосистемы",
      "reason": "Демонстрирует глубокое понимание и практический опыт",
      "examples": ["Объяснил lifecycle методы с примерами", "Рассказал про оптимизацию рендеринга"]
    }}
  ]
}}

ВАЖНО: Анализируй только реальные вопросы интервьюера (ИНТЕРВЬЮЕР:) и ответы кандидата (КАНДИДАТ:). Игнорируй общение с ИИ-ментором."""
        return prompt

    def validate_vacancy_content(self, content: str) -> bool:
        """Валидирует, является ли контент вакансией через AI."""
        try:
            prompt = f"""
Проанализируй следующий текст и определи, является ли он вакансией или объявлением о работе.

ТЕКСТ ДЛЯ АНАЛИЗА:
{content[:2000]}

КРИТЕРИИ ВАКАНСИИ:
- Описание должности или роли
- Требования к кандидату (навыки, опыт, образование)
- Обязанности или задачи
- Условия работы (зарплата, график, формат работы)
- Информация о компании-работодателе
- Контактная информация для отклика

ОТВЕТЬ ТОЛЬКО:
- "ДА" - если это вакансия или объявление о работе
- "НЕТ" - если это любой другой контент (статья, новость, блог, реклама товаров/услуг, развлекательный контент и т.д.)

ОТВЕТ:"""

            response = self.model.generate_content(prompt)
            result = response.text.strip().upper()
            
            # Проверяем ответ AI
            is_vacancy = "ДА" in result and "НЕТ" not in result
            logger.info(f"AI vacancy validation result: {result} -> {is_vacancy}")
            
            return is_vacancy
            
        except Exception as e:
            logger.error(f"Error validating vacancy content with AI: {e}")
            # В случае ошибки возвращаем False для безопасности
            return False

    def _format_analysis_for_display(self, analysis_data: dict) -> str:
        """Форматирует JSON результат анализа в читаемый текст для фронтенда."""
        try:
            technical_score = analysis_data.get("technical_skills_score", 0)
            personal_score = analysis_data.get("personal_skills_score", 0)
            details = analysis_data.get("details", {})
            quality = details.get("quality", {})
            remarks = details.get("remarks", {})
            
            formatted_text = f"""📊 РЕЗУЛЬТАТЫ АНАЛИЗА ИНТЕРВЬЮ

🔧 ТЕХНИЧЕСКИЕ НАВЫКИ: {technical_score}/100
👤 ПЕРСОНАЛЬНЫЕ НАВЫКИ: {personal_score}/100

📈 КАЧЕСТВО ОТВЕТОВ:
"""
            
            # Добавляем оценки качества
            for criterion, data in quality.items():
                score = data.get("score", 0)
                reason = data.get("reason", "")
                formatted_text += f"• {criterion.upper()}: {score}/100\n  {reason}\n\n"
            
            # Добавляем замечания
            if remarks:
                formatted_text += "💡 ДЕТАЛЬНЫЕ ЗАМЕЧАНИЯ:\n\n"
                
                # Ошибки
                errors = remarks.get("errors", [])
                if errors:
                    formatted_text += "❌ ОБЛАСТИ ДЛЯ УЛУЧШЕНИЯ:\n"
                    for i, error in enumerate(errors, 1):
                        text = error.get("text", "")
                        reason = error.get("reason", "")
                        formatted_text += f"{i}. {text}\n   Причина: {reason}\n\n"
                
                # Советы
                tips = remarks.get("tips", [])
                if tips:
                    formatted_text += "💡 РЕКОМЕНДАЦИИ:\n"
                    for i, tip in enumerate(tips, 1):
                        text = tip.get("text", "")
                        reason = tip.get("reason", "")
                        formatted_text += f"{i}. {text}\n   Обоснование: {reason}\n\n"
                
                # Сильные стороны
                strengths = remarks.get("strengths", [])
                if strengths:
                    formatted_text += "✅ СИЛЬНЫЕ СТОРОНЫ:\n"
                    for i, strength in enumerate(strengths, 1):
                        text = strength.get("text", "")
                        reason = strength.get("reason", "")
                        formatted_text += f"{i}. {text}\n   Обоснование: {reason}\n\n"
            
            formatted_text += "\n🎯 Анализ завершен успешно!"
            
            return formatted_text
            
        except Exception as e:
            logger.error(f"Error formatting analysis for display: {e}")
            return f"Анализ выполнен. Технические навыки: {analysis_data.get('technical_skills_score', 0)}/100, Персональные навыки: {analysis_data.get('personal_skills_score', 0)}/100"

    # ===== STREAMING МЕТОДЫ =====
    
    async def send_message_with_context_stream(self, cache_id: str, messages: list, new_message: str) -> AsyncGenerator[str, None]:
        """Streaming отправка сообщения с использованием кэшированного контекста и оптимизированным thinking budget."""
        try:
            # Импортируем анализатор сложности
            from app.question_complexity_analyzer import QuestionComplexityAnalyzer
            
            # Анализируем сложность вопроса для оптимального thinking budget
            analyzer = QuestionComplexityAnalyzer()
            thinking_budget = analyzer.get_adaptive_budget(
                message=new_message,
                has_image=False,  # Для текстовых сообщений
                conversation_length=len(messages)
            )
            
            # Формируем историю диалога
            contents = []
            for msg in messages:
                contents.append({
                    "role": "user" if msg.message_type == "user" else "model",
                    "parts": [{"text": msg.content}]
                })
            
            # Добавляем новое сообщение
            contents.append({
                "role": "user",
                "parts": [{"text": new_message}]
            })
            
            # Формируем запрос с streaming и оптимизированным thinking budget
            data = {
                "cached_content": cache_id,
                "contents": contents,
                "generationConfig": {
                    "thinkingConfig": {
                        "thinkingBudget": thinking_budget  # Динамический thinking budget
                    },
                    "temperature": 0.7,
                    "maxOutputTokens": 8192
                }
            }
            
            headers = {
                'x-goog-api-key': self.api_key,
                'Content-Type': 'application/json'
            }
            
            logger.info(f"Starting streaming with thinking budget: {thinking_budget}, {len(contents)} messages")
            start_time = time.time()
            
            # Используем aiohttp для async streaming
            timeout = aiohttp.ClientTimeout(total=60)
            
            # Настройка прокси для aiohttp если необходимо
            proxy_url = self._get_proxy_url()
            
            async with aiohttp.ClientSession(timeout=timeout) as session:
                async with session.post(
                    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse',
                    headers=headers,
                    json=data,
                    proxy=proxy_url  # Прокси передаем напрямую в запрос
                ) as response:
                    
                    if response.status != 200:
                        error_text = await response.text()
                        logger.error(f"Gemini streaming API error (HTTP {response.status}): {error_text}")
                        yield f"Error: Gemini API returned {response.status}"
                        return
                    
                    # Обрабатываем streaming response
                    full_response = ""
                    chunk_count = 0
                    first_chunk_time = None
                    
                    async for line in response.content:
                        try:
                            line = line.decode('utf-8').strip()
                            if not line or not line.startswith('data: '):
                                continue
                                
                            # Убираем префикс "data: "
                            json_data = line[6:]
                            if json_data == '[DONE]':
                                break
                                
                            # Парсим JSON chunk
                            chunk_data = json.loads(json_data)
                            
                            # Извлекаем текст из chunk
                            if "candidates" in chunk_data and len(chunk_data["candidates"]) > 0:
                                parts = chunk_data["candidates"][0].get("content", {}).get("parts", [])
                                for part in parts:
                                    if "text" in part:
                                        chunk_text = part["text"]
                                        full_response += chunk_text
                                        chunk_count += 1
                                        
                                        # Отмечаем время первого chunk
                                        if first_chunk_time is None:
                                            first_chunk_time = time.time()
                                            time_to_first_chunk_ms = int((first_chunk_time - start_time) * 1000)
                                            logger.info(f"First chunk with thinking budget {thinking_budget} in {time_to_first_chunk_ms}ms")
                                        
                                        yield chunk_text
                                        
                        except json.JSONDecodeError as e:
                            logger.warning(f"Failed to parse streaming chunk: {e}")
                            continue
                        except Exception as e:
                            logger.error(f"Error processing streaming chunk: {e}")
                            continue
                    
                    total_time_ms = int((time.time() - start_time) * 1000)
                    logger.info(f"Streaming completed: {chunk_count} chunks, {len(full_response)} chars, {total_time_ms}ms total, thinking budget: {thinking_budget}")
                    
        except Exception as e:
            logger.error(f"Error in streaming message to Gemini: {e}")
            yield f"Error: {str(e)}"

    async def send_image_with_context_stream(self, cache_id: str, messages: list, image_path: str, 
                                           user_message: str = None) -> AsyncGenerator[str, None]:
        """Streaming отправка изображения с использованием кэшированного контекста."""
        try:
            # Читаем изображение и кодируем в base64
            with open(image_path, 'rb') as image_file:
                image_data = base64.b64encode(image_file.read()).decode('utf-8')
            
            # Формируем историю диалога (аналогично обычному методу)
            contents = []
            for msg in messages:
                if msg.message_type == "user_image":
                    if msg.file_path and os.path.exists(msg.file_path):
                        try:
                            with open(msg.file_path, 'rb') as f:
                                msg_image_data = base64.b64encode(f.read()).decode('utf-8')
                            contents.append({
                                "role": "user",
                                "parts": [
                                    {"text": msg.content or "Скриншот"},
                                    {
                                        "inline_data": {
                                            "mime_type": "image/png",
                                            "data": msg_image_data
                                        }
                                    }
                                ]
                            })
                        except Exception as e:
                            logger.error(f"Error reading screenshot file {msg.file_path}: {e}")
                            contents.append({
                                "role": "user",
                                "parts": [{"text": msg.content or "Скриншот (файл недоступен)"}]
                            })
                    else:
                        contents.append({
                            "role": "user",
                            "parts": [{"text": msg.content or "Скриншот"}]
                        })
                else:
                    contents.append({
                        "role": "user" if msg.message_type == "user" else "model",
                        "parts": [{"text": msg.content}]
                    })
            
            # Добавляем новое изображение
            parts = []
            if user_message:
                parts.append({"text": user_message})
            
            parts.append({
                "inline_data": {
                    "mime_type": "image/png",
                    "data": image_data
                }
            })
            
            contents.append({
                "role": "user",
                "parts": parts
            })
            
            # Формируем запрос с streaming
            data = {
                "cached_content": cache_id,
                "contents": contents,
                "generationConfig": {
                    "temperature": 0.7,
                    "maxOutputTokens": 8192
                }
            }
            
            headers = {
                'x-goog-api-key': self.api_key,
                'Content-Type': 'application/json'
            }
            
            logger.info(f"Starting streaming image request to Gemini")
            start_time = time.time()
            
            # Используем aiohttp для async streaming
            timeout = aiohttp.ClientTimeout(total=60)
            
            # Настройка прокси для aiohttp если необходимо
            proxy_url = self._get_proxy_url()
            
            async with aiohttp.ClientSession(timeout=timeout) as session:
                async with session.post(
                    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse',
                    headers=headers,
                    json=data,
                    proxy=proxy_url  # Прокси передаем напрямую в запрос
                ) as response:
                    
                    if response.status != 200:
                        error_text = await response.text()
                        logger.error(f"Gemini streaming image API error (HTTP {response.status}): {error_text}")
                        yield f"Error: Gemini API returned {response.status}"
                        return
                    
                    # Обрабатываем streaming response
                    full_response = ""
                    chunk_count = 0
                    first_chunk_time = None
                    
                    async for line in response.content:
                        try:
                            line = line.decode('utf-8').strip()
                            if not line or not line.startswith('data: '):
                                continue
                                
                            # Убираем префикс "data: "
                            json_data = line[6:]
                            if json_data == '[DONE]':
                                break
                                
                            # Парсим JSON chunk
                            chunk_data = json.loads(json_data)
                            
                            # Извлекаем текст из chunk
                            if "candidates" in chunk_data and len(chunk_data["candidates"]) > 0:
                                parts = chunk_data["candidates"][0].get("content", {}).get("parts", [])
                                for part in parts:
                                    if "text" in part:
                                        chunk_text = part["text"]
                                        full_response += chunk_text
                                        chunk_count += 1
                                        
                                        # Отмечаем время первого chunk
                                        if first_chunk_time is None:
                                            first_chunk_time = time.time()
                                            time_to_first_chunk_ms = int((first_chunk_time - start_time) * 1000)
                                            logger.info(f"First image chunk received in {time_to_first_chunk_ms}ms")
                                        
                                        yield chunk_text
                                        
                        except json.JSONDecodeError as e:
                            logger.warning(f"Failed to parse streaming chunk: {e}")
                            continue
                        except Exception as e:
                            logger.error(f"Error processing streaming chunk: {e}")
                            continue
                    
                    total_time_ms = int((time.time() - start_time) * 1000)
                    logger.info(f"Image streaming completed: {chunk_count} chunks, {len(full_response)} chars, {total_time_ms}ms total")
                    
        except Exception as e:
            logger.error(f"Error in streaming image to Gemini: {e}")
            yield f"Error: {str(e)}"

    async def generate_content(self, prompt: str) -> str:
        """Генерация контента с помощью Gemini API через HTTP с поддержкой прокси"""
        try:
            headers = {
                'x-goog-api-key': self.api_key,
                'Content-Type': 'application/json'
            }
            
            data = {
                "contents": [
                    {
                        "role": "user",
                        "parts": [{"text": prompt}]
                    }
                ]
            }
            
            # Настройка прокси (аналогично другим методам в проекте)
            proxy_url = self._get_proxy_url()
            proxies = {}
            if proxy_url:
                proxies = {
                    'http': proxy_url,
                    'https': proxy_url
                }
                logger.info(f"Using proxy for generate_content: {proxy_url}")
            
            response = requests.post(
                'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
                headers=headers,
                json=data,
                proxies=proxies,
                timeout=60  # Увеличенный таймаут для SOCKS прокси
            )
            
            if response.status_code == 200:
                result = response.json()
                if "candidates" in result and len(result["candidates"]) > 0:
                    return result["candidates"][0]["content"]["parts"][0]["text"]
                else:
                    raise Exception("No response candidates from Gemini")
            else:
                error_text = response.text
                raise Exception(f"Gemini API error {response.status_code}: {error_text}")
                
        except Exception as e:
            logger.error(f"Error generating content: {e}")
            raise
    
    async def generate_content_async(self, prompt: str) -> str:
        """Асинхронная генерация контента с помощью Gemini API через HTTP с поддержкой прокси"""
        try:
            headers = {
                'x-goog-api-key': self.api_key,
                'Content-Type': 'application/json'
            }
            
            data = {
                "contents": [
                    {
                        "role": "user",
                        "parts": [{"text": prompt}]
                    }
                ]
            }
            
            # Настройка прокси для aiohttp
            proxy_url = self._get_proxy_url()
            
            timeout = aiohttp.ClientTimeout(total=60)  # Увеличенный таймаут для SOCKS прокси
            
            async with aiohttp.ClientSession(timeout=timeout) as session:
                async with session.post(
                    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
                    headers=headers,
                    json=data,
                    proxy=proxy_url  # Прокси для aiohttp
                ) as response:
                    
                    if response.status == 200:
                        result = await response.json()
                        if "candidates" in result and len(result["candidates"]) > 0:
                            return result["candidates"][0]["content"]["parts"][0]["text"]
                        else:
                            raise Exception("No response candidates from Gemini")
                    else:
                        error_text = await response.text()
                        raise Exception(f"Gemini API error {response.status}: {error_text}")
                        
        except Exception as e:
            logger.error(f"Error generating content async: {e}")
            raise



