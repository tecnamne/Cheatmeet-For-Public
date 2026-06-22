# app/projects.py
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.orm import Session, joinedload
from typing import List
import logging
import json
import requests
import asyncio
import aiohttp
import re
from datetime import datetime

from app.db import get_db
from app.auth import get_current_user
from app.models import User, InterviewProject, InterviewStage, Session as SessionModel, SessionMessage
import aiohttp
import asyncio
import re
from bs4 import BeautifulSoup
from typing import Optional
from fastapi import Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import and_
from datetime import datetime
from app.db import get_db
from app.auth import get_current_user_hybrid
from app.models import (
    User,
    InterviewProject,
    InterviewStage,
    Session as SessionModel,
    SessionMessage
)
from app.schemas import (
    InterviewProjectListResponse,
    InterviewProjectListItem,
    InterviewProjectCreateRequest,
    InterviewProjectCreateResponse,
    InterviewProjectUpdateRequest,
    InterviewProjectUpdateResponse,
    InterviewProjectDetailResponse,
    InterviewerQuestion,
    CandidateQuestion,
    InterviewProjectDeleteResponse,
    InterviewProjectAdvanceStageRequest,
    InterviewProjectAdvanceStageResponse,
    InterviewProjectGenerationStatusResponse,
    InterviewStagesResponse
)
from app.gemini_service import GeminiService
from app.question_generation_service import question_generation_service

logger = logging.getLogger(__name__)


async def _fetch_hh_via_api(vacancy_id: str) -> str:
    """
    Получает данные вакансии через официальный API HeadHunter
    Используется как fallback когда веб-скрапинг блокируется
    """
    try:
        api_url = f"https://api.hh.ru/vacancies/{vacancy_id}"
        headers = {
            'User-Agent': 'AI Interview Copilot Interview Preparation App (support@example.com)',
            'HH-User-Agent': 'AI Interview Copilot Interview Preparation App (support@example.com)',
        }
        
        timeout = aiohttp.ClientTimeout(total=10)
        async with aiohttp.ClientSession(timeout=timeout) as session:
            async with session.get(api_url, headers=headers) as response:
                if response.status != 200:
                    logger.warning(f"HH API returned status {response.status} for vacancy {vacancy_id}")
                    return ""
                
                data = await response.json()
                
                # Формируем текст вакансии из API данных
                content_parts = []
                
                if data.get('name'):
                    content_parts.append(f"ВАКАНСИЯ: {data['name']}")
                    logger.info(f"HH API: Found vacancy title: {data['name']}")
                
                if data.get('salary'):
                    salary_info = data['salary']
                    salary_text = []
                    if salary_info.get('from'):
                        salary_text.append(f"от {salary_info['from']}")
                    if salary_info.get('to'):
                        salary_text.append(f"до {salary_info['to']}")
                    if salary_info.get('currency'):
                        salary_text.append(salary_info['currency'])
                    if salary_text:
                        content_parts.append(f"ЗАРПЛАТА: {' '.join(salary_text)}")
                
                if data.get('employer', {}).get('name'):
                    content_parts.append(f"КОМПАНИЯ: {data['employer']['name']}")
                    logger.info(f"HH API: Found company: {data['employer']['name']}")
                
                if data.get('description'):
                    # Описание в API приходит в HTML, очищаем теги
                    desc_soup = BeautifulSoup(data['description'], 'html.parser')
                    desc_text = desc_soup.get_text(separator='\n', strip=True)
                    content_parts.append(f"ОПИСАНИЕ:\n{desc_text}")
                    logger.info(f"HH API: Found description, length: {len(desc_text)} chars")
                
                if data.get('key_skills'):
                    skills = [skill['name'] for skill in data['key_skills']]
                    if skills:
                        content_parts.append(f"КЛЮЧЕВЫЕ НАВЫКИ: {', '.join(skills)}")
                
                if not content_parts:
                    logger.warning(f"HH API: No content extracted for vacancy {vacancy_id}")
                    return ""
                
                result = '\n\n'.join(content_parts)
                logger.info(f"HH API: Successfully extracted {len(content_parts)} sections, total length: {len(result)} chars")
                return result
                
    except Exception as e:
        logger.error(f"Error fetching vacancy via HH API: {str(e)}")
        return ""


async def fetch_vacancy_content(url: str) -> str:
    """
    Загружает и интеллектуально парсит содержимое страницы вакансии по URL.
    Извлекает только релевантный контент, игнорируя навигацию, рекламу и интерфейс платформы.
    
    Args:
        url: URL вакансии
        
    Returns:
        Текстовое содержимое вакансии или пустая строка при ошибке
    """
    try:
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
            'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7',
            'Accept-Encoding': 'gzip, deflate, br',
            'DNT': '1',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1',
            'Sec-Fetch-Dest': 'document',
            'Sec-Fetch-Mode': 'navigate',
            'Sec-Fetch-Site': 'none',
            'Sec-Fetch-User': '?1',
            'Cache-Control': 'max-age=0',
        }
        
        timeout = aiohttp.ClientTimeout(total=15)  # 15 секунд таймаут
        
        # Создаем сессию с cookie jar для поддержки куки
        cookie_jar = aiohttp.CookieJar()
        async with aiohttp.ClientSession(timeout=timeout, cookie_jar=cookie_jar) as session:
            async with session.get(url, headers=headers, allow_redirects=True) as response:
                if response.status != 200:
                    logger.warning(f"Failed to fetch vacancy URL {url}: HTTP {response.status}")
                    return ""
                
                html_content = await response.text()
                
                # ПРОВЕРКА: Если HH вернул страницу с ошибкой
                if 'Произошла ошибка' in html_content or 'Попробуйте перезагрузить' in html_content:
                    logger.error(f"HeadHunter returned error page, likely bot detection. URL: {url}")
                    # Попробуем использовать API HH вместо scraping
                    if 'hh.ru/vacancy/' in url:
                        vacancy_id = url.split('/vacancy/')[-1].split('?')[0]
                        logger.info(f"Trying to use HH API for vacancy ID: {vacancy_id}")
                        api_content = await _fetch_hh_via_api(vacancy_id)
                        if api_content:
                            return api_content
                    return ""
                
                # Парсим HTML с помощью BeautifulSoup
                soup = BeautifulSoup(html_content, 'html.parser')
                
                # Удаляем ненужные элементы
                for element in soup(['script', 'style', 'nav', 'header', 'footer', 'iframe', 'noscript']):
                    element.decompose()
                
                # Удаляем рекламу, навигацию и ДРУГИЕ ВАКАНСИИ по классам/id (общие паттерны)
                unwanted_classes = [
                    'advertisement', 'ad', 'ads', 'promo', 'banner', 
                    'navigation', 'nav', 'menu', 'sidebar', 'related',
                    'similar', 'recommendations', 'footer', 'header',
                    'cookies', 'popup', 'modal', 'overlay',
                    # HeadHunter специфичные классы для других вакансий
                    'vacancy-serp', 'vacancy-card', 'vacancy-item',
                    'similar-vacancies', 'recommended-vacancies',
                    'other-vacancies', 'company-vacancies'
                ]
                for unwanted in unwanted_classes:
                    for element in soup.find_all(class_=re.compile(unwanted, re.I)):
                        element.decompose()
                    for element in soup.find_all(id=re.compile(unwanted, re.I)):
                        element.decompose()
                
                # Удаляем все элементы с несколькими вакансиями (списки, карточки)
                for element in soup.find_all(attrs={'data-qa': re.compile('vacancy-serp|similar|recommended', re.I)}):
                    element.decompose()
                
                # Специфичная обработка для HeadHunter
                if 'hh.ru' in url or 'headhunter' in url.lower():
                    vacancy_content = _parse_headhunter_vacancy(soup)
                # Можно добавить другие платформы
                elif 'superjob.ru' in url:
                    vacancy_content = _parse_superjob_vacancy(soup)
                else:
                    # Универсальный парсер для других сайтов
                    vacancy_content = _parse_generic_vacancy(soup)
                
                if not vacancy_content:
                    logger.warning(f"Could not extract vacancy content from {url}")
                    return ""
                
                # Очистка и нормализация текста
                vacancy_content = re.sub(r'\s+', ' ', vacancy_content).strip()
                
                # Ограничиваем длину (оставляем больше места для деталей)
                max_length = 8000
                if len(vacancy_content) > max_length:
                    vacancy_content = vacancy_content[:max_length] + "..."
                
                # ОТЛАДКА: Логируем первые 500 символов для проверки качества парсинга
                logger.info(f"Successfully parsed vacancy from {url}, length: {len(vacancy_content)} chars")
                logger.info(f"Parsed content preview (first 500 chars): {vacancy_content[:500]}")
                return vacancy_content
                    
    except asyncio.TimeoutError:
        logger.warning(f"Timeout when fetching vacancy URL: {url}")
        return ""
    except Exception as e:
        logger.error(f"Error fetching vacancy content from {url}: {str(e)}")
        return ""


def _parse_headhunter_vacancy(soup: BeautifulSoup) -> str:
    """Парсит вакансию с HeadHunter (hh.ru)"""
    content_parts = []
    
    try:
        logger.info("HH Parser: Starting to parse HeadHunter vacancy")
        
        # ВАЖНО: Сначала удаляем все карточки похожих/рекомендуемых вакансий
        # Это предотвратит смешивание контента разных вакансий
        removed_similar = 0
        for similar_block in soup.find_all(class_=re.compile('similar|recommended|vacancy-serp|vacancy-card|vacancy-item', re.I)):
            similar_block.decompose()
            removed_similar += 1
        logger.info(f"HH Parser: Removed {removed_similar} similar vacancy blocks")
        
        # Удаляем блоки с другими вакансиями компании
        removed_other = 0
        for other_vacancies in soup.find_all(attrs={'data-qa': re.compile('vacancies-from-company|similar-vacancies', re.I)}):
            other_vacancies.decompose()
            removed_other += 1
        logger.info(f"HH Parser: Removed {removed_other} other vacancy blocks")
        
        # Название вакансии - ищем ТОЛЬКО H1 (главный заголовок страницы)
        title = soup.find('h1', attrs={'data-qa': 'vacancy-title'})
        if not title:
            logger.info("HH Parser: Title not found by data-qa, trying class selector")
            title = soup.find('h1', class_=re.compile('bloko-header|title', re.I))
        if not title:
            logger.info("HH Parser: Title not found by class, trying any H1")
            title = soup.find('h1')
        
        if title:
            title_text = title.get_text(strip=True)
            content_parts.append(f"ВАКАНСИЯ: {title_text}")
            logger.info(f"HH Parser: Found title: {title_text}")
        else:
            logger.warning("HH Parser: Title not found!")
        
        # Зарплата
        salary = soup.find(attrs={'data-qa': 'vacancy-salary'})
        if not salary:
            salary = soup.find(attrs={'data-qa': re.compile('salary', re.I)})
        if not salary:
            salary = soup.find(class_=re.compile('salary|compensation', re.I))
        if salary:
            salary_text = salary.get_text(strip=True)
            content_parts.append(f"ЗАРПЛАТА: {salary_text}")
            logger.info(f"HH Parser: Found salary: {salary_text}")
        else:
            logger.info("HH Parser: Salary not found (optional)")
        
        # Компания - ищем по data-qa
        company = soup.find(attrs={'data-qa': 'vacancy-company-name'})
        if not company:
            logger.info("HH Parser: Company not found by data-qa, trying alternatives")
            company = soup.find('a', attrs={'data-qa': re.compile('company|employer', re.I)})
        if not company:
            company = soup.find('a', class_=re.compile('employer|company', re.I))
        if company:
            company_text = company.get_text(strip=True)
            content_parts.append(f"КОМПАНИЯ: {company_text}")
            logger.info(f"HH Parser: Found company: {company_text}")
        else:
            logger.warning("HH Parser: Company not found!")
        
        # Основной блок с описанием вакансии - пробуем множество вариантов
        description = None
        
        # Попытка 1: data-qa="vacancy-description"
        description = soup.find(attrs={'data-qa': 'vacancy-description'})
        if description:
            logger.info("HH Parser: Found description by data-qa='vacancy-description'")
        
        # Попытка 2: любой data-qa с description
        if not description:
            logger.info("HH Parser: Trying data-qa with 'description' pattern")
            description = soup.find(attrs={'data-qa': re.compile('description', re.I)})
            if description:
                logger.info(f"HH Parser: Found description by data-qa pattern: {description.get('data-qa')}")
        
        # Попытка 3: класс с vacancy-description
        if not description:
            logger.info("HH Parser: Trying class with 'vacancy-description'")
            description = soup.find('div', class_=re.compile('vacancy-description', re.I))
            if description:
                logger.info("HH Parser: Found description by vacancy-description class")
        
        # Попытка 4: класс просто description
        if not description:
            logger.info("HH Parser: Trying class with 'description'")
            description = soup.find('div', class_=re.compile('^description', re.I))
            if description:
                logger.info("HH Parser: Found description by description class")
        
        # Попытка 5: ищем самый большой div с текстом
        if not description:
            logger.info("HH Parser: Trying to find largest text block")
            all_divs = soup.find_all('div')
            max_length = 0
            largest_div = None
            for div in all_divs:
                text = div.get_text(strip=True)
                if len(text) > max_length and len(text) > 500:  # Минимум 500 символов
                    max_length = len(text)
                    largest_div = div
            if largest_div:
                description = largest_div
                logger.info(f"HH Parser: Found largest text block with {max_length} chars")
        
        if description:
            desc_text = description.get_text(separator='\n', strip=True)
            content_parts.append(f"ОПИСАНИЕ:\n{desc_text}")
            logger.info(f"HH Parser: Successfully extracted description, length: {len(desc_text)} chars")
        else:
            logger.error("HH Parser: Description block not found after all attempts!")
        
        if not content_parts:
            logger.error("HH Parser: No content extracted at all, falling back to generic parser")
            return _parse_generic_vacancy(soup)
        
        result = '\n\n'.join(content_parts)
        logger.info(f"HH Parser: Successfully extracted {len(content_parts)} sections, total length: {len(result)} chars")
        return result
        
    except Exception as e:
        logger.error(f"Error parsing HeadHunter vacancy: {str(e)}", exc_info=True)
        return _parse_generic_vacancy(soup)


def _parse_superjob_vacancy(soup: BeautifulSoup) -> str:
    """Парсит вакансию с SuperJob"""
    content_parts = []
    
    try:
        # Название
        title = soup.find('h1')
        if title:
            content_parts.append(f"ВАКАНСИЯ: {title.get_text(strip=True)}")
        
        # Компания
        company = soup.find(class_=re.compile('company'))
        if company:
            content_parts.append(f"КОМПАНИЯ: {company.get_text(strip=True)}")
        
        # Описание
        description = soup.find('div', class_=re.compile('description|text'))
        if description:
            content_parts.append(f"ОПИСАНИЕ:\n{description.get_text(separator='\n', strip=True)}")
        
        return '\n\n'.join(content_parts)
        
    except Exception as e:
        logger.error(f"Error parsing SuperJob vacancy: {str(e)}")
        return _parse_generic_vacancy(soup)


def _parse_generic_vacancy(soup: BeautifulSoup) -> str:
    """
    Универсальный парсер для вакансий с неизвестных платформ.
    Ищет основной контент по семантическим тегам и паттернам.
    """
    content_parts = []
    
    try:
        logger.info("Generic Parser: Starting generic vacancy parsing")
        
        # Название вакансии (обычно h1)
        title = soup.find('h1')
        if title:
            title_text = title.get_text(strip=True)
            content_parts.append(f"ВАКАНСИЯ: {title_text}")
            logger.info(f"Generic Parser: Found title: {title_text}")
        else:
            logger.warning("Generic Parser: Title (h1) not found")
        
        # Ищем основной контент по semantic HTML5 тегам
        main_content = soup.find('main') or soup.find('article') or soup.find(attrs={'role': 'main'})
        
        if main_content:
            # Извлекаем текст из main контента
            text = main_content.get_text(separator='\n', strip=True)
            content_parts.append(text)
            logger.info(f"Generic Parser: Found main content via semantic tags, length: {len(text)} chars")
        else:
            logger.info("Generic Parser: Semantic tags not found, searching for largest text block")
            # Fallback: ищем наибольший текстовый блок
            # Обычно описание вакансии - это самый большой блок текста
            text_blocks = []
            for tag in soup.find_all(['div', 'section', 'article']):
                # Исключаем блоки с классами навигации/сайдбаров
                classes = ' '.join(tag.get('class', []))
                if any(word in classes.lower() for word in ['nav', 'menu', 'sidebar', 'footer', 'header']):
                    continue
                    
                text = tag.get_text(separator=' ', strip=True)
                if len(text) > 200:  # Минимальная длина для описания вакансии
                    text_blocks.append((len(text), text, tag.name))
            
            if text_blocks:
                # Берем самый большой блок
                text_blocks.sort(reverse=True)
                largest_text = text_blocks[0][1]
                largest_tag = text_blocks[0][2]
                content_parts.append(largest_text)
                logger.info(f"Generic Parser: Found largest text block in <{largest_tag}>, length: {len(largest_text)} chars")
            else:
                logger.warning("Generic Parser: No suitable text blocks found")
        
        if not content_parts or len('\n'.join(content_parts)) < 100:
            logger.warning("Generic Parser: Extracted content too small, using body fallback")
            # Последний fallback - просто весь текст body
            body = soup.find('body')
            if body:
                body_text = body.get_text(separator=' ', strip=True)[:5000]
                logger.info(f"Generic Parser: Using body fallback, length: {len(body_text)} chars")
                return body_text
            logger.error("Generic Parser: Even body tag not found!")
            return ""
        
        result = '\n\n'.join(content_parts)
        logger.info(f"Generic Parser: Successfully extracted content, total length: {len(result)} chars")
        return result
        
    except Exception as e:
        logger.error(f"Error in generic vacancy parser: {str(e)}", exc_info=True)
        # Совсем последний fallback
        body = soup.find('body')
        if body:
            return body.get_text(separator=' ', strip=True)[:5000]
        return ""


async def get_session_history_for_ai(session_id: int, user_guid: str, db) -> str:
    """
    Получает историю сессии и форматирует её для AI анализа
    
    Args:
        session_id: ID сессии
        user_id: ID пользователя для проверки доступа
        db: Database session
        
    Returns:
        Отформатированная история диалога или пустая строка при ошибке
    """
    try:
        # Проверяем, что сессия принадлежит пользователю
        session = db.query(SessionModel).filter(
            SessionModel.id == session_id,
            SessionModel.user_guid == user_guid
        ).first()
        
        if not session:
            logger.warning(f"Session {session_id} not found or access denied for user {user_guid}")
            return ""
        
        # Получаем сообщения интервью (транскрипции)
        messages = db.query(SessionMessage).filter(
            SessionMessage.session_id == session_id,
            SessionMessage.message_type.in_(["transcription", "candidate_trans"])
        ).order_by(SessionMessage.created_at.asc()).all()
        
        if not messages:
            logger.info(f"No interview history found for session {session_id}")
            return ""
        
        # Форматируем историю для AI
        history_lines = []
        for msg in messages:
            if msg.message_type == "transcription":
                # Сообщения интервьюера
                history_lines.append(f"ИНТЕРВЬЮЕР: {msg.content}")
            elif msg.message_type == "candidate_trans":
                # Сообщения кандидата
                history_lines.append(f"КАНДИДАТ: {msg.content}")
        
        history_text = "\n".join(history_lines)
        logger.info(f"Retrieved {len(messages)} interview messages from session {session_id}")
        return history_text
        
    except Exception as e:
        logger.error(f"Error retrieving session history {session_id}: {str(e)}")
        return ""


async def extract_job_title_from_vacancy(vacancy_url: str = None, vacancy_text: str = None, job_title: str = None) -> str:
    """
    Извлекает название вакансии из URL или текста вакансии с помощью AI
    
    Args:
        vacancy_url: URL вакансии
        vacancy_text: Текст вакансии 
        job_title: Название должности (приоритетное)
        
    Returns:
        Название вакансии или дефолтное значение
    """
    # Если job_title указан, используем его
    if job_title and job_title.strip():
        return job_title.strip()
    
    # Если нет ни URL, ни текста вакансии
    if not vacancy_url and not vacancy_text:
        return "Проект подготовки к интервью"
    
    try:
        gemini_service = GeminiService()
        
        # Формируем контент для анализа
        content = ""
        
        # Если есть URL, пытаемся загрузить содержимое
        if vacancy_url:
            logger.info(f"Fetching vacancy content from URL: {vacancy_url}")
            url_content = await fetch_vacancy_content(vacancy_url)
            if url_content:
                content += f"Содержимое вакансии с {vacancy_url}:\n{url_content}\n\n"
                logger.info(f"Successfully fetched {len(url_content)} characters from URL")
            else:
                content += f"URL вакансии: {vacancy_url}\n"
                logger.warning(f"Could not fetch content from URL: {vacancy_url}")
        
        # Добавляем текст если есть
        if vacancy_text:
            content += f"Дополнительное описание вакансии: {vacancy_text}"
            
        if not content.strip():
            return "Проект подготовки к интервью"
        
        prompt = f"""
Извлеки точное название должности из информации о вакансии. Верни ТОЛЬКО название должности без дополнительного текста.

{content}

Требования к ответу:
- Верни только название должности (например: "QA инженер по автоматизации (Python)", "Senior Backend Developer", "Frontend Developer")
- Сохраняй оригинальное название должности как оно указано в вакансии
- Не добавляй префиксы типа "Должность:", "Вакансия:" и т.д.
- Если указаны технологии в скобках, сохраняй их
- Если не можешь определить точное название, верни "Специалист"
"""
        
        # Отправляем запрос к AI
        ai_response = await gemini_service.generate_content_async(prompt)
        
        if ai_response and ai_response.strip():
            # Очищаем ответ от лишних символов
            extracted_title = ai_response.strip().strip('"').strip("'")
            # Ограничиваем длину
            if len(extracted_title) > 100:
                extracted_title = extracted_title[:100].strip()
            return extracted_title if extracted_title else "Проект подготовки к интервью"
        else:
            return "Проект подготовки к интервью"
            
    except Exception as e:
        logger.error(f"Error extracting job title: {str(e)}")
        return "Проект подготовки к интервью"


def start_background_generation(project_id: int):
    """
    Синхронная wrapper функция для запуска генерации в BackgroundTask
    Создает новое DB соединение для фоновой задачи
    """
    try:
        import asyncio
        from app.db import get_db
        
        logger.info(f"Starting background generation for project {project_id}")
        
        # Создаем новое DB соединение для фоновой задачи
        db = next(get_db())
        try:
            # Запускаем асинхронную генерацию в новом event loop
            result = asyncio.run(question_generation_service.start_generation_with_new_db(project_id))
            logger.info(f"Background generation started for project {project_id}: {result}")
        finally:
            db.close()
            
    except Exception as e:
        logger.error(f"Error in background generation wrapper for project {project_id}: {str(e)}")


def start_background_stage_advancement(project_id: int, new_stage_id: int, session_id: int = None, user_guid: str = None):
    """
    Синхронная wrapper функция для запуска генерации при смене этапа в BackgroundTask
    Создает новое DB соединение для фоновой задачи
    """
    try:
        import asyncio
        from app.db import get_db
        
        logger.info(f"Starting background stage advancement generation for project {project_id}, stage {new_stage_id}")
        
        # Создаем новое DB соединение для фоновой задачи
        db = next(get_db())
        try:
            # Запускаем асинхронную генерацию для смены этапа
            result = asyncio.run(generate_stage_questions_background(project_id, new_stage_id, session_id, user_guid, db))
            logger.info(f"Background stage advancement completed for project {project_id}: {result}")
        finally:
            db.close()
            
    except Exception as e:
        logger.error(f"Error in background stage advancement wrapper for project {project_id}: {str(e)}")


async def generate_stage_questions_background(project_id: int, new_stage_id: int, session_id: int = None, user_guid: str = None, db_session = None):
    """
    Асинхронная генерация вопросов для нового этапа в фоновом режиме
    """
    try:
        if not db_session:
            from app.db import get_db
            db_session = next(get_db())
        
        # Получаем проект
        project = db_session.query(InterviewProject).filter(
            InterviewProject.id == project_id
        ).first()
        
        if not project:
            logger.error(f"Project {project_id} not found during background stage advancement")
            return
        
        # Получаем новый этап
        new_stage = db_session.query(InterviewStage).filter(
            InterviewStage.id == new_stage_id
        ).first()
        
        if not new_stage:
            logger.error(f"Stage {new_stage_id} not found during background stage advancement")
            return
        
        # Обновляем статус генерации
        project.generation_status = "in_progress"
        project.generation_started_at = datetime.utcnow()
        project.generation_error = None
        db_session.commit()
        
        # Получаем историю сессии если указана
        session_history = ""
        if session_id and user_guid:
            logger.info(f"Retrieving session history from session {session_id} for stage advancement generation")
            session_history = await get_session_history_for_ai(session_id, user_guid, db_session)
        
        # ВАЖНО: Очищаем vacancy_description от возможного HTML-мусора
        # Это предотвращает AI-галлюцинации при перегенерации вопросов
        vacancy_description = project.vacancy_description or f"Ссылка на вакансию: {project.vacancy_url}"
        
        # ПРОВЕРКА: Если vacancy_description пустой, короткий или содержит только URL - загружаем контент
        is_empty_or_url_only = (
            not vacancy_description or 
            len(vacancy_description.strip()) < 100 or 
            vacancy_description.strip().startswith("Ссылка на вакансию:")
        )
        
        if is_empty_or_url_only and project.vacancy_url:
            logger.info(f"[STAGE_REGEN] vacancy_description is empty or too short ({len(vacancy_description) if vacancy_description else 0} chars), fetching content from URL: {project.vacancy_url}")
            try:
                fetched_content = await fetch_vacancy_content(project.vacancy_url)
                if fetched_content and len(fetched_content) > 100:
                    vacancy_description = fetched_content
                    # Сохраняем загруженный контент в БД для будущих использований
                    project.vacancy_description = fetched_content
                    db_session.commit()
                    logger.info(f"[STAGE_REGEN] Successfully fetched and saved vacancy content: {len(fetched_content)} chars")
                else:
                    logger.warning(f"[STAGE_REGEN] Failed to fetch vacancy content or content too short")
            except Exception as e:
                logger.error(f"[STAGE_REGEN] Error fetching vacancy content: {e}")
        
        # Если в описании есть HTML-теги, очищаем их
        if vacancy_description and ('<' in vacancy_description or '>' in vacancy_description):
            logger.info(f"[STAGE_REGEN] Cleaning HTML from vacancy_description for project {project_id}")
            try:
                # Парсим как HTML
                soup = BeautifulSoup(vacancy_description, 'html.parser')
                
                # Удаляем блоки с похожими вакансиями, рекламой, навигацией
                for unwanted in soup.find_all(class_=re.compile('similar|recommended|vacancy-serp|vacancy-card|vacancy-item|ad-|promo|banner|footer|header|navigation|sidebar', re.I)):
                    unwanted.decompose()
                
                # Удаляем блоки по data-атрибутам
                for unwanted in soup.find_all(attrs={'data-qa': re.compile('vacancies-from-company|similar-vacancies|recommended', re.I)}):
                    unwanted.decompose()
                
                # Получаем очищенный текст
                cleaned_text = soup.get_text(separator='\n', strip=True)
                
                # Удаляем множественные пустые строки
                cleaned_text = re.sub(r'\n\s*\n+', '\n\n', cleaned_text)
                
                vacancy_description = cleaned_text.strip()
                logger.info(f"[STAGE_REGEN] Cleaned vacancy description from {len(project.vacancy_description)} to {len(vacancy_description)} chars")
            except Exception as e:
                logger.warning(f"[STAGE_REGEN] Error cleaning HTML from vacancy_description: {e}")
                # Если не удалось очистить - используем как есть
        
        vacancy_info = vacancy_description
        
        # ОТЛАДКА: Логируем что будет передано в AI
        logger.info(f"[STAGE_REGEN] Vacancy info length: {len(vacancy_info)} chars")
        logger.info(f"[STAGE_REGEN] Vacancy info preview (first 1000 chars): {vacancy_info[:1000]}")
        logger.info(f"[STAGE_REGEN] Project title: {project.title}")
        logger.info(f"[STAGE_REGEN] Project vacancy_url: {project.vacancy_url}")
        
        # Формируем промпт для AI
        
        prompt = f"""
Ты — эксперт по подготовке к собеседованиям. На основе информации о вакансии сгенерируй вопросы для этапа "{new_stage.display_name}".

ИНФОРМАЦИЯ О ВАКАНСИИ:
{vacancy_info}

Должность: {project.title}

{"История прошедшего интервью:" if session_history else ""}
{session_history}

{"ВАЖНО: Учти результаты прошедшего интервью при генерации вопросов. Избегай повторения уже заданных вопросов. Сосредоточься на новых аспектах, соответствующих этапу '" + new_stage.display_name + "'. Если кандидат показал слабые стороны в прошлом интервью, включи вопросы для их проверки." if session_history else ""}

КРИТИЧЕСКИ ВАЖНО:
1. Используй ТОЛЬКО информацию из текста вакансии выше
2. НЕ добавляй информацию, которой нет в описании вакансии
3. НЕ упоминай компании, проекты или технологии, которые не указаны в вакансии
4. Если в вакансии упоминается конкретная компания - используй ЭТУ компанию в вопросах
5. Если в вакансии упоминаются конкретные проекты/продукты - используй ИХ в вопросах
6. Формулируй вопросы на основе ФАКТИЧЕСКОЙ информации из вакансии, а не своих предположений
7. ЗАПРЕЩЕНО упоминать компании, которых нет в тексте вакансии выше
8. ЗАПРЕЩЕНО упоминать проекты/продукты, которых нет в тексте вакансии

ПРИМЕРЫ НЕПРАВИЛЬНЫХ ВОПРОСОВ (ТАКИХ НЕ ДЕЛАЙ):
❌ "Каковы основные метрики успеха в Банке ВТБ?" (если ВТБ не указан в вакансии)
❌ "Расскажите о вашем опыте с проектом Петербургская Недвижимость" (если этого проекта нет в вакансии)

ПРАВИЛЬНЫЕ ВОПРОСЫ должны быть основаны СТРОГО на информации из вакансии!

Сгенерируй JSON в следующем формате:
{{
  "interviewer": [
    {{
      "question": "Вопрос интервьюера (основан на реальной информации из вакансии)",
      "answer": "Рекомендуемый ответ кандидата"
    }}
  ],
  "candidate": [
    {{
      "question": "Вопрос, который кандидат может задать интервьюеру (основан на информации из вакансии)",
      "explanation": "Объяснение, зачем задавать этот вопрос"
    }}
  ]
}}

Генерируй 5-8 вопросов от интервьюера и 3-5 вопросов для кандидата.
Вопросы должны быть релевантными для этапа "{new_stage.display_name}" и основаны СТРОГО на информации из вакансии.
"""
        
        # Генерируем новые вопросы через Gemini
        gemini_service = GeminiService()
        ai_response = await gemini_service.generate_content(prompt)
        
        # Очищаем ответ от возможных лишних символов
        cleaned_response = ai_response.strip()
        if cleaned_response.startswith('```json'):
            cleaned_response = cleaned_response[7:]
        if cleaned_response.endswith('```'):
            cleaned_response = cleaned_response[:-3]
        cleaned_response = cleaned_response.strip()
        
        # Парсим JSON ответ
        new_questions = json.loads(cleaned_response)
        logger.info(f"Generated {len(new_questions.get('interviewer', []))} interviewer questions and {len(new_questions.get('candidate', []))} candidate questions for stage advancement background generation")
        
        # Обновляем проект с новыми вопросами
        project.questions = new_questions
        project.generation_status = "completed"
        project.generation_completed_at = datetime.utcnow()
        project.generation_error = None
        
        db_session.commit()
        logger.info(f"Background stage advancement generation completed successfully for project {project_id}")
        
    except json.JSONDecodeError as e:
        logger.error(f"JSON decode error during background stage advancement: {str(e)}")
        # В случае ошибки парсинга, помечаем генерацию как неудачную
        project.generation_status = "failed"
        project.generation_error = f"Ошибка парсинга ответа AI: {str(e)}"
        project.generation_completed_at = datetime.utcnow()
        project.questions = {"interviewer": [], "candidate": []}
        db_session.commit()
        
    except Exception as e:
        logger.error(f"Error during background stage advancement generation for project {project_id}: {str(e)}")
        # В случае любой ошибки, помечаем генерацию как неудачную
        project.generation_status = "failed"
        project.generation_error = str(e)
        project.generation_completed_at = datetime.utcnow()
        db_session.commit()


router = APIRouter(prefix="/api/backend/projects", tags=["projects"])

# Инициализация Gemini сервиса
gemini_service = GeminiService()


@router.get("", response_model=InterviewProjectListResponse)
async def get_user_projects(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Получение всех проектов пользователя
    Возвращает: название вакансии, этап, дата создания, флаг наличия связанных сессий
    """
    try:
        # Получаем проекты пользователя с информацией об этапах
        projects = db.query(InterviewProject)\
            .options(joinedload(InterviewProject.current_stage))\
            .filter(InterviewProject.user_guid == current_user.guid)\
            .order_by(InterviewProject.created_at.desc())\
            .all()
        
        # Получаем все ID проектов для проверки связанных сессий одним запросом
        project_ids = [p.id for p in projects]
        
        # Получаем количество сессий для каждого проекта одним запросом
        from sqlalchemy import func
        sessions_count = db.query(
            SessionModel.project_id,
            func.count(SessionModel.id).label('count')
        ).filter(
            SessionModel.project_id.in_(project_ids),
            SessionModel.user_guid == current_user.guid
        ).group_by(SessionModel.project_id).all()
        
        # Создаем словарь для быстрого поиска
        sessions_by_project = {project_id: count for project_id, count in sessions_count}
        
        # Формируем список проектов
        project_items = []
        for project in projects:
            has_sessions = sessions_by_project.get(project.id, 0) > 0
            
            project_items.append(InterviewProjectListItem(
                id=project.id,
                job_title=project.title,
                company_name=project.company_name or "Не указана",  # Используем company_name из БД
                stage_name=project.current_stage.display_name if project.current_stage else "Не указан",
                stage_id=project.current_stage_id,
                created_at=project.created_at,
                status=project.status,
                generation_status=project.generation_status,
                has_linked_sessions=has_sessions
            ))
        
        return InterviewProjectListResponse(
            success=True,
            message="Проекты успешно получены",
            projects=project_items,
            total_count=len(project_items)
        )
        
    except Exception as e:
        logger.error(f"Error getting user projects: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ошибка при получении проектов"
        )


@router.post("", response_model=InterviewProjectCreateResponse)
async def create_project(
    project_data: InterviewProjectCreateRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Создание нового проекта подготовки к интервью
    Проект создается немедленно, генерация вопросов происходит в фоне
    """
    try:
        # Проверяем, что этап существует
        stage = db.query(InterviewStage).filter(
            InterviewStage.id == project_data.stage_id
        ).first()
        
        if not stage:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Указанный этап интервью не найден"
            )

        # Извлекаем название вакансии с помощью AI
        project_title = await extract_job_title_from_vacancy(
            vacancy_url=project_data.vacancy_url,
            vacancy_text=project_data.vacancy_text,
            job_title=project_data.job_title
        )

        # КРИТИЧЕСКОЕ ИСПРАВЛЕНИЕ: Если vacancy_text пустой, парсим URL автоматически
        vacancy_description_text = project_data.vacancy_text
        company_name = None  # Название компании будем извлекать из контента
        
        if not vacancy_description_text or vacancy_description_text.strip() == "":
            if project_data.vacancy_url:
                logger.info(f"Vacancy text is empty, parsing URL: {project_data.vacancy_url}")
                try:
                    gemini_service = GeminiService()
                    vacancy_description_text = gemini_service.analyze_vacancy_page(project_data.vacancy_url)
                    logger.info(f"Parsed vacancy content: {len(vacancy_description_text)} chars")
                except Exception as e:
                    logger.error(f"Failed to parse vacancy URL: {e}")
                    vacancy_description_text = f"Ссылка на вакансию: {project_data.vacancy_url}"
            else:
                vacancy_description_text = "Описание вакансии не указано"
        
        # Извлекаем название компании из vacancy_description_text
        if vacancy_description_text and len(vacancy_description_text) > 100:
            try:
                import re
                # Ищем "КОМПАНИЯ: название" в распарсенном тексте
                company_match = re.search(r'КОМПАНИЯ:\s*(.+?)(?:\n|$)', vacancy_description_text)
                if company_match:
                    company_name = company_match.group(1).strip()
                    logger.info(f"Extracted company name: {company_name}")
            except Exception as e:
                logger.warning(f"Failed to extract company name: {e}")

        # Создаем новый проект НЕМЕДЛЕННО без ожидания ИИ
        new_project = InterviewProject(
            user_guid=current_user.guid,
            title=project_title,
            company_name=company_name,  # Сохраняем название компании
            vacancy_url=project_data.vacancy_url,
            vacancy_description=vacancy_description_text,  # Используем распарсенный текст
            current_stage_id=project_data.stage_id,
            status="active",
            questions={"interviewer": [], "candidate": []},  # Пустые вопросы изначально
            generation_status="pending",  # Генерация ожидается
            created_at=datetime.utcnow()
        )
        
        db.add(new_project)
        db.commit()
        db.refresh(new_project)
        
        logger.info(f"Created project {new_project.id} for user {current_user.guid}, starting background generation")
        
        # Запускаем генерацию вопросов в фоне через wrapper функцию
        background_tasks.add_task(
            start_background_generation,
            new_project.id
        )
        
        return InterviewProjectCreateResponse(
            success=True,
            message="Проект создан! Вопросы генерируются в фоне.",
            project_id=new_project.id,
            company_name=company_name,  # Возвращаем название компании
            generation_status="pending",
            estimated_completion_time=30  # Примерное время генерации
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating project: {str(e)}")
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ошибка при создании проекта"
        )


@router.get("/stages", response_model=InterviewStagesResponse)
async def get_interview_stages(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Получение всех доступных этапов интервью
    Возвращает список всех этапов для выбора пользователем
    """
    try:
        # Получаем все этапы интервью, отсортированные по порядку
        stages = db.query(InterviewStage)\
            .order_by(InterviewStage.order_index.asc())\
            .all()
        
        # Формируем список этапов
        stage_items = []
        for stage in stages:
            stage_items.append({
                "id": stage.id,
                "name": stage.name,
                "display_name": stage.display_name,
                "description": stage.description,
                "order_index": stage.order_index
            })
        
        return InterviewStagesResponse(
            success=True,
            message="Этапы интервью успешно получены",
            stages=stage_items,
            total_count=len(stage_items)
        )
        
    except Exception as e:
        logger.error(f"Error getting interview stages: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ошибка при получении этапов интервью"
        )


@router.get("/{project_id}/generation-status", response_model=InterviewProjectGenerationStatusResponse)
async def get_project_generation_status(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Получение статуса генерации вопросов для проекта
    Используется для polling на frontend
    """
    try:
        # Получаем проект пользователя
        project = db.query(InterviewProject).filter(
            InterviewProject.id == project_id,
            InterviewProject.user_guid == current_user.guid
        ).first()
        
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Проект не найден"
            )
        
        # Подсчитываем количество вопросов если генерация завершена
        questions_count = None
        if project.generation_status == "completed" and project.questions:
            try:
                questions_data = project.questions
                if isinstance(questions_data, dict):
                    questions_count = {
                        "interviewer": len(questions_data.get("interviewer", [])),
                        "candidate": len(questions_data.get("candidate", []))
                    }
            except Exception as e:
                logger.warning(f"Error counting questions for project {project_id}: {str(e)}")
        
        # Оценка времени до завершения
        estimated_completion_time = None
        if project.generation_status == "in_progress":
            # Примерная оценка: 30 секунд для генерации
            if project.generation_started_at:
                elapsed_seconds = (datetime.utcnow() - project.generation_started_at).total_seconds()
                estimated_completion_time = max(0, 30 - int(elapsed_seconds))
            else:
                estimated_completion_time = 30
        
        return InterviewProjectGenerationStatusResponse(
            success=True,
            message="Статус генерации получен",
            project_id=project.id,
            generation_status=project.generation_status or "pending",
            generation_started_at=project.generation_started_at,
            generation_completed_at=project.generation_completed_at,
            generation_error=project.generation_error,
            generation_retry_count=project.generation_retry_count or 0,
            questions_count=questions_count,
            estimated_completion_time=estimated_completion_time
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting generation status for project {project_id}: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ошибка при получении статуса генерации"
        )


@router.get("/{project_id}", response_model=InterviewProjectDetailResponse)
async def get_project_detail(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Получение детальной информации о проекте
    Возвращает: название, этап, дата создания, описание вакансии, ссылку, вопросы, связанные сессии
    """
    try:
        project = db.query(InterviewProject)\
            .options(joinedload(InterviewProject.current_stage))\
            .filter(
                InterviewProject.id == project_id,
                InterviewProject.user_guid == current_user.guid
            ).first()
        
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Проект не найден"
            )
        
        # Парсим вопросы из JSONB поля
        questions = project.questions or {}
        
        # Формируем вопросы интервьюеру (кандидат задает интервьюеру)
        interviewer_questions = []
        for q in questions.get("candidate", []):
            interviewer_questions.append(InterviewerQuestion(
                question=q.get("question", ""),
                explanation=q.get("explanation", "")
            ))
        
        # Формируем вопросы кандидату (интервьюер задает кандидату)
        candidate_questions = []
        for q in questions.get("interviewer", []):
            candidate_questions.append(CandidateQuestion(
                question=q.get("question", ""),
                explanation="Вопрос от интервьюера",
                answer=q.get("answer", "")
            ))
        
        # Получаем связанные сессии
        from app.models import Session as SessionModel
        from app.schemas import LinkedSessionInfo
        
        linked_sessions_data = db.query(SessionModel).filter(
            SessionModel.project_id == project_id,
            SessionModel.user_guid == current_user.guid
        ).order_by(SessionModel.created_at.desc()).all()
        
        linked_sessions = []
        for session in linked_sessions_data:
            # Вычисляем длительность сессии
            if session.closed_at and session.created_at:
                duration_minutes = int((session.closed_at - session.created_at).total_seconds() / 60)
            else:
                # Для активных сессий вычисляем от начала до сейчас
                from datetime import datetime
                duration_minutes = int((datetime.utcnow() - session.created_at).total_seconds() / 60)
            
            linked_sessions.append(LinkedSessionInfo(
                session_id=session.id,
                position=session.position,
                goal=session.goal,
                created_at=session.created_at,
                closed_at=session.closed_at,
                is_active=session.is_active,
                duration_minutes=duration_minutes
            ))
        
        return InterviewProjectDetailResponse(
            id=project.id,
            title=project.title,
            stage_name=project.current_stage.display_name if project.current_stage else "Не указан",
            created_at=project.created_at,
            vacancy_description=project.vacancy_description,
            vacancy_url=project.vacancy_url,
            interviewer_questions=interviewer_questions,
            candidate_questions=candidate_questions,
            generation_status=project.generation_status,
            generation_started_at=project.generation_started_at,
            generation_completed_at=project.generation_completed_at,
            generation_error=project.generation_error,
            linked_sessions=linked_sessions
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting project detail: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ошибка при получении детальной информации о проекте"
        )


@router.put("/{project_id}", response_model=InterviewProjectUpdateResponse)
async def update_project(
    project_id: int,
    project_data: InterviewProjectUpdateRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Редактирование проекта подготовки к интервью
    Обновляет: ссылку, описание, этап (НЕ обновляет название вакансии)
    Если требуется регенерация вопросов - происходит в фоне
    """
    try:
        # Находим проект пользователя
        project = db.query(InterviewProject)\
            .filter(
                InterviewProject.id == project_id,
                InterviewProject.user_guid == current_user.guid
            ).first()
        
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Проект не найден"
            )
        
        # Проверяем, нужно ли регенерировать вопросы
        needs_regeneration = (
            project_data.stage_id != project.current_stage_id or  # Изменился этап
            project_data.vacancy_text != project.vacancy_description or  # Изменилось описание
            project_data.vacancy_url != project.vacancy_url  # Изменилась ссылка
        )
        
        # Проверяем, что новый этап существует
        stage = db.query(InterviewStage).filter(
            InterviewStage.id == project_data.stage_id
        ).first()
        
        if not stage:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Указанный этап интервью не найден"
            )
        
        # Обновляем поля проекта (НЕ обновляем title - название вакансии)
        if project_data.vacancy_url is not None:
            project.vacancy_url = project_data.vacancy_url
        if project_data.vacancy_text is not None:
            project.vacancy_description = project_data.vacancy_text
        if project_data.job_title is not None:
            # Обновляем только если это не пустая строка
            if project_data.job_title.strip():
                project.title = project_data.job_title
        
        project.current_stage_id = project_data.stage_id
        project.updated_at = datetime.utcnow()
        
        if needs_regeneration:
            # Устанавливаем статус генерации и запускаем в фоне
            project.generation_status = "pending"
            project.generation_started_at = datetime.utcnow()
            logger.info(f"Project {project_id} updated with changes requiring regeneration - starting background generation")
            
            # Запускаем регенерацию вопросов в фоне
            background_tasks.add_task(
                start_background_generation,
                project.id
            )
            
            db.commit()
            
            return InterviewProjectUpdateResponse(
                success=True,
                message="Проект обновлен! Вопросы регенерируются в фоне."
            )
        else:
            # Обновление без регенерации - немедленный ответ
            logger.info(f"Project {project_id} updated without requiring regeneration")
            db.commit()
            
            return InterviewProjectUpdateResponse(
                success=True,
                message="Проект успешно обновлен"
            )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating project: {str(e)}")
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ошибка при обновлении проекта"
        )


@router.delete("/{project_id}", response_model=InterviewProjectDeleteResponse)
async def delete_project(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Удаление проекта подготовки к интервью
    """
    try:
        # Находим проект пользователя
        project = db.query(InterviewProject)\
            .filter(
                InterviewProject.id == project_id,
                InterviewProject.user_guid == current_user.guid
            ).first()
        
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Проект не найден"
            )
        
        # Сохраняем название для логирования
        project_title = project.title
        
        # Удаляем проект
        db.delete(project)
        db.commit()
        
        logger.info(f"Project '{project_title}' (ID: {project_id}) deleted by user {current_user.guid}")
        
        return InterviewProjectDeleteResponse(
            success=True,
            message=f"Проект '{project_title}' успешно удален"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting project {project_id}: {str(e)}")
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ошибка при удалении проекта"
        )


@router.post("/{project_id}/advance-stage", response_model=InterviewProjectAdvanceStageResponse)
async def advance_project_stage(
    project_id: int,
    stage_data: InterviewProjectAdvanceStageRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Переход проекта на следующий этап интервью
    Этап меняется мгновенно, вопросы генерируются в фоне
    """
    try:
        # Находим проект пользователя
        project = db.query(InterviewProject)\
            .filter(
                InterviewProject.id == project_id,
                InterviewProject.user_guid == current_user.guid
            ).first()
        
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Проект не найден"
            )
        
        # Проверяем, что новый этап существует
        new_stage = db.query(InterviewStage).filter(
            InterviewStage.id == stage_data.stage_id
        ).first()
        
        if not new_stage:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Указанный этап интервью не найден"
            )
        
        # Проверяем, что это действительно другой этап
        if project.current_stage_id == stage_data.stage_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Проект уже находится на указанном этапе"
            )
        
        # МГНОВЕННО меняем этап и устанавливаем статус генерации
        old_stage_name = project.current_stage.display_name if project.current_stage else "Неизвестный этап"
        project.current_stage_id = stage_data.stage_id
        project.questions = {"interviewer": [], "candidate": []}  # Очищаем старые вопросы
        project.generation_status = "pending"  # Ожидает генерации
        project.generation_started_at = None
        project.generation_completed_at = None  
        project.generation_error = None
        project.updated_at = datetime.utcnow()
        
        db.commit()
        db.refresh(project)
        
        logger.info(f"Project '{project.title}' (ID: {project_id}) stage changed from '{old_stage_name}' to '{new_stage.display_name}' by user {current_user.guid}, starting background generation")
        
        # Запускаем генерацию вопросов в фоне
        background_tasks.add_task(
            start_background_stage_advancement,
            project_id,
            stage_data.stage_id,
            stage_data.session_id,
            current_user.id
        )
        
        return InterviewProjectAdvanceStageResponse(
            success=True,
            message=f"Проект переведён на этап: {new_stage.display_name}. Вопросы генерируются в фоне.",
            project_id=project.id,
            new_stage_name=new_stage.display_name,
            generation_status="pending",
            estimated_completion_time=30  # Примерное время генерации
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error advancing project stage: {str(e)}")
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Ошибка при переходе на следующий этап"
        )


        # Конец файла
