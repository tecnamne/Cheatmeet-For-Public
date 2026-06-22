# app/question_generation_service.py
import asyncio
import json
import logging
from datetime import datetime
from typing import Dict, Optional, Tuple
from sqlalchemy.orm import Session

from app.models import InterviewProject, InterviewStage
from app.gemini_service import GeminiService
from app.db import get_db

logger = logging.getLogger(__name__)


class QuestionGenerationService:
    """
    Сервис для асинхронной генерации вопросов для проектов собеседований
    """
    
    def __init__(self):
        self.gemini_service = GeminiService()
        self.max_retries = 3
        self.retry_delay = 5  # секунд
    
    async def start_generation(self, project_id: int, db: Session) -> bool:
        """
        Запускает процесс генерации вопросов для проекта
        
        Args:
            project_id: ID проекта
            db: Сессия базы данных
            
        Returns:
            bool: True если генерация запущена успешно
        """
        try:
            project = db.query(InterviewProject).filter(
                InterviewProject.id == project_id
            ).first()
            
            if not project:
                logger.error(f"Project {project_id} not found")
                return False
            
            # Обновляем статус - генерация началась
            project.generation_status = "in_progress"
            project.generation_started_at = datetime.utcnow()
            project.generation_error = None
            project.generation_retry_count = 0
            db.commit()
            
            logger.info(f"Started question generation for project {project_id}")
            
            # Запускаем генерацию в фоне
            asyncio.create_task(self._generate_questions_background(project_id))
            
            return True
            
        except Exception as e:
            logger.error(f"Error starting generation for project {project_id}: {str(e)}")
            return False
    
    async def start_generation_with_new_db(self, project_id: int) -> bool:
        """
        Запускает процесс генерации вопросов для проекта с новым DB соединением
        Предназначен для использования в BackgroundTasks
        
        Args:
            project_id: ID проекта
            
        Returns:
            bool: True если генерация запущена успешно
        """
        try:
            # Создаем новое DB соединение для фоновой задачи
            db = next(get_db())
            
            try:
                project = db.query(InterviewProject).filter(
                    InterviewProject.id == project_id
                ).first()
                
                if not project:
                    logger.error(f"Project {project_id} not found")
                    return False
                
                # Обновляем статус - генерация началась
                project.generation_status = "in_progress"
                project.generation_started_at = datetime.utcnow()
                project.generation_error = None
                project.generation_retry_count = 0
                db.commit()
                
                logger.info(f"Started question generation for project {project_id}")
                
                # Запускаем генерацию в фоне с отдельным DB соединением
                await self._generate_questions_background_with_new_db(project_id)
                
                return True
                
            finally:
                db.close()
                
        except Exception as e:
            logger.error(f"Error starting generation for project {project_id}: {str(e)}")
            return False
    
    async def _generate_questions_background(self, project_id: int):
        """
        Фоновая задача для генерации вопросов
        
        Args:
            project_id: ID проекта
        """
        db = next(get_db())
        
        try:
            project = db.query(InterviewProject).filter(
                InterviewProject.id == project_id
            ).first()
            
            if not project:
                logger.error(f"Project {project_id} not found in background task")
                return
            
            # Получаем информацию об этапе
            stage = db.query(InterviewStage).filter(
                InterviewStage.id == project.current_stage_id
            ).first()
            
            if not stage:
                await self._mark_generation_failed(
                    project, 
                    "Этап интервью не найден", 
                    db
                )
                return
            
            # Пытаемся сгенерировать вопросы с повторными попытками
            success = False
            for attempt in range(self.max_retries):
                try:
                    logger.info(f"Generation attempt {attempt + 1}/{self.max_retries} for project {project_id}")
                    
                    questions_data = await self._generate_questions_with_ai(project, stage)
                    
                    if questions_data:
                        # Успешная генерация
                        project.questions = questions_data
                        project.generation_status = "completed"
                        project.generation_completed_at = datetime.utcnow()
                        project.generation_error = None
                        db.commit()
                        
                        logger.info(f"Successfully generated questions for project {project_id}")
                        success = True
                        break
                    
                except Exception as e:
                    logger.error(f"Generation attempt {attempt + 1} failed for project {project_id}: {str(e)}")
                    project.generation_retry_count = attempt + 1
                    
                    if attempt < self.max_retries - 1:
                        db.commit()
                        await asyncio.sleep(self.retry_delay)
                    else:
                        # Последняя попытка неудачна
                        await self._mark_generation_failed(
                            project, 
                            f"Генерация не удалась после {self.max_retries} попыток: {str(e)}", 
                            db
                        )
            
            if not success:
                # Если все попытки неудачны, добавляем fallback вопросы
                await self._add_fallback_questions(project, stage, db)
                
        except Exception as e:
            logger.error(f"Critical error in background generation for project {project_id}: {str(e)}")
            
            # Пытаемся обновить статус проекта
            try:
                project = db.query(InterviewProject).filter(
                    InterviewProject.id == project_id
                ).first()
                
                if project:
                    await self._mark_generation_failed(
                        project, 
                        f"Критическая ошибка генерации: {str(e)}", 
                        db
                    )
            except:
                pass
        finally:
            db.close()
    
    async def _generate_questions_background_with_new_db(self, project_id: int):
        """
        Фоновая задача для генерации вопросов с новым DB соединением
        Предназначена для использования в BackgroundTasks
        
        Args:
            project_id: ID проекта
        """
        db = next(get_db())
        
        try:
            project = db.query(InterviewProject).filter(
                InterviewProject.id == project_id
            ).first()
            
            if not project:
                logger.error(f"Project {project_id} not found in background task")
                return
            
            # Получаем информацию об этапе
            stage = db.query(InterviewStage).filter(
                InterviewStage.id == project.current_stage_id
            ).first()
            
            if not stage:
                await self._mark_generation_failed(
                    project, 
                    "Этап интервью не найден", 
                    db
                )
                return
            
            # Пытаемся сгенерировать вопросы с повторными попытками
            success = False
            for attempt in range(self.max_retries):
                try:
                    logger.info(f"Generation attempt {attempt + 1}/{self.max_retries} for project {project_id}")
                    
                    questions_data = await self._generate_questions_with_ai(project, stage)
                    
                    if questions_data:
                        # Успешная генерация
                        project.questions = questions_data
                        project.generation_status = "completed"
                        project.generation_completed_at = datetime.utcnow()
                        project.generation_error = None
                        db.commit()
                        
                        logger.info(f"Successfully generated questions for project {project_id}")
                        success = True
                        break
                    
                except Exception as e:
                    logger.error(f"Generation attempt {attempt + 1} failed for project {project_id}: {str(e)}")
                    project.generation_retry_count = attempt + 1
                    
                    if attempt < self.max_retries - 1:
                        db.commit()
                        await asyncio.sleep(self.retry_delay)
                    else:
                        # Последняя попытка неудачна
                        await self._mark_generation_failed(
                            project, 
                            f"Генерация не удалась после {self.max_retries} попыток: {str(e)}", 
                            db
                        )
            
            if not success:
                # Если все попытки неудачны, добавляем fallback вопросы
                await self._add_fallback_questions(project, stage, db)
                
        except Exception as e:
            logger.error(f"Critical error in background generation for project {project_id}: {str(e)}")
            
            # Пытаемся обновить статус проекта
            try:
                project = db.query(InterviewProject).filter(
                    InterviewProject.id == project_id
                ).first()
                
                if project:
                    await self._mark_generation_failed(
                        project, 
                        f"Критическая ошибка генерации: {str(e)}", 
                        db
                    )
            except:
                pass
        finally:
            db.close()
    
    async def _generate_questions_with_ai(
        self, 
        project: InterviewProject, 
        stage: InterviewStage
    ) -> Optional[Dict]:
        """
        Генерация вопросов с помощью ИИ
        
        Args:
            project: Проект
            stage: Этап интервью
            
        Returns:
            Dict с вопросами или None при ошибке
        """
        vacancy_info = project.vacancy_description or f"Ссылка на вакансию: {project.vacancy_url}"
        
        # ОТЛАДКА: Логируем что именно передаем AI
        logger.info(f"=== VACANCY INFO FOR AI (project {project.id}) ===")
        logger.info(f"Title: {project.title}")
        logger.info(f"Vacancy info length: {len(vacancy_info)} chars")
        logger.info(f"Vacancy info content (first 1000 chars):\n{vacancy_info[:1000]}")
        logger.info(f"=== END VACANCY INFO ===")
        
        prompt = f"""
Ты — эксперт по подготовке к собеседованиям. На основе информации о вакансии сгенерируй вопросы для этапа "{stage.display_name}".

ИНФОРМАЦИЯ О ВАКАНСИИ:
{vacancy_info}

Должность: {project.title}

КРИТИЧЕСКИ ВАЖНО:
1. Используй ТОЛЬКО информацию из текста вакансии выше
2. НЕ добавляй информацию, которой нет в описании вакансии
3. НЕ упоминай компании, проекты или технологии, которые не указаны в вакансии
4. Если в вакансии упоминается конкретная компания - используй ЭТУ компанию в вопросах
5. Если в вакансии упоминаются конкретные проекты/продукты - используй ИХ в вопросах
6. Формулируй вопросы на основе ФАКТИЧЕСКОЙ информации из вакансии, а не своих предположений
7. ЗАПРЕЩЕНО упоминать компании, которых нет в тексте вакансии выше (например, если в вакансии указана компания "UB GAMES", НЕ упоминай "ВТБ", "Сбербанк", "Яндекс" и т.д.)
8. ЗАПРЕЩЕНО упоминать проекты/продукты, которых нет в тексте вакансии (например, если в вакансии указана игра "BLACK RUSSIA", НЕ упоминай "Петербургскую Недвижимость", "банковские продукты" и т.д.)

ПРИМЕРЫ НЕПРАВИЛЬНЫХ ВОПРОСОВ (ТАКИХ НЕ ДЕЛАЙ):
❌ "Каковы основные метрики успеха в Банке ВТБ?" (если ВТБ не указан в вакансии)
❌ "Расскажите о вашем опыте с проектом Петербургская Недвижимость" (если этого проекта нет в вакансии)
❌ "Как вы видите развитие продукта в финтех-сфере?" (если вакансия не про финтех)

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
Вопросы должны быть конкретными, релевантными для этапа "{stage.display_name}" и основаны СТРОГО на информации из вакансии.
"""
        
        try:
            # Вызываем Gemini API для генерации
            logger.info(f"Calling Gemini API for project {project.id}, stage: {stage.display_name}")
            ai_response = await self.gemini_service.generate_content(prompt)
            
            # Логируем raw response для отладки
            logger.info(f"Gemini raw response length: {len(ai_response) if ai_response else 0} chars")
            if not ai_response:
                logger.warning("Gemini returned empty response")
                return None
                
            # Логируем первые 200 символов ответа для отладки
            logger.info(f"Gemini response preview: {ai_response[:200]}...")
            
        except Exception as e:
            logger.error(f"Error calling Gemini API for project {project.id}: {str(e)}")
            return None
        
        try:
            # Очищаем ответ от возможных лишних символов
            cleaned_response = ai_response.strip()
            
            # Если ответ содержит дополнительный текст, извлекаем JSON блок
            if "```json" in cleaned_response:
                # Извлекаем содержимое между ```json и ```
                start = cleaned_response.find("```json") + 7
                end = cleaned_response.find("```", start)
                if end != -1:
                    cleaned_response = cleaned_response[start:end].strip()
                    logger.info("Extracted JSON from markdown block")
                else:
                    # Если нет закрывающего ```, берём всё после ```json
                    cleaned_response = cleaned_response[start:].strip()
                    logger.info("Extracted JSON from markdown block (no closing ```)")
            elif "```" in cleaned_response and "{" in cleaned_response:
                # Может быть просто ``` без json
                start = cleaned_response.find("```")
                # Ищем начало JSON объекта после ```
                json_start = cleaned_response.find("{", start)
                if json_start != -1:
                    end = cleaned_response.find("```", json_start)
                    if end != -1:
                        cleaned_response = cleaned_response[json_start:end].strip()
                        logger.info("Extracted JSON from code block")
                    else:
                        cleaned_response = cleaned_response[json_start:].strip()
                        logger.info("Extracted JSON from code block (no closing ```)")
            elif "{" in cleaned_response and "}" in cleaned_response:
                # Нет markdown блоков, но есть JSON где-то в тексте
                json_start = cleaned_response.find("{")
                json_end = cleaned_response.rfind("}") + 1
                if json_start != -1 and json_end > json_start:
                    cleaned_response = cleaned_response[json_start:json_end].strip()
                    logger.info("Extracted JSON from plain text")
            
            # Дополнительная проверка пустого ответа после очистки
            if not cleaned_response:
                logger.warning("Response is empty after cleaning")
                return None
                
            logger.info(f"Cleaned response length: {len(cleaned_response)} chars")
            
        except Exception as e:
            logger.error(f"Error cleaning Gemini response: {str(e)}")
            return None
        
        try:
            # Парсим JSON ответ
            questions_data = json.loads(cleaned_response)
            logger.info("Successfully parsed JSON response")
            
        except json.JSONDecodeError as e:
            logger.error(f"JSON parsing error: {str(e)}")
            logger.error(f"Failed to parse response: {cleaned_response[:500]}...")
            return None
        except Exception as e:
            logger.error(f"Unexpected error during JSON parsing: {str(e)}")
            return None
        
        try:
            # Валидируем структуру
            if not isinstance(questions_data, dict):
                logger.error("AI response is not a valid JSON object")
                return None
            
            if "interviewer" not in questions_data:
                logger.error("AI response missing 'interviewer' key")
                return None
                
            if "candidate" not in questions_data:
                logger.error("AI response missing 'candidate' key")  
                return None
            
            # Валидируем содержимое
            interviewer_questions = questions_data.get("interviewer", [])
            candidate_questions = questions_data.get("candidate", [])
            
            if not isinstance(interviewer_questions, list):
                logger.error("Interviewer questions is not a list")
                return None
                
            if not isinstance(candidate_questions, list):
                logger.error("Candidate questions is not a list")
                return None
                
            interviewer_count = len(interviewer_questions)
            candidate_count = len(candidate_questions)
            
            if interviewer_count == 0:
                logger.warning("No interviewer questions generated")
                
            if candidate_count == 0:
                logger.warning("No candidate questions generated")
            
            logger.info(f"Successfully validated: {interviewer_count} interviewer questions and {candidate_count} candidate questions")
            
            return questions_data
            
        except Exception as e:
            logger.error(f"Error validating questions structure: {str(e)}")
            return None
    
    async def _add_fallback_questions(
        self, 
        project: InterviewProject, 
        stage: InterviewStage, 
        db: Session
    ):
        """
        Добавляет базовые вопросы при неудаче ИИ генерации
        
        Args:
            project: Проект
            stage: Этап интервью
            db: Сессия БД
        """
        fallback_questions = self._get_fallback_questions_by_stage(stage.name)
        
        project.questions = fallback_questions
        project.generation_status = "completed"
        project.generation_completed_at = datetime.utcnow()
        project.generation_error = "Использованы базовые вопросы из-за ошибки ИИ генерации"
        db.commit()
        
        logger.info(f"Added fallback questions for project {project.id}")
    
    async def _mark_generation_failed(
        self, 
        project: InterviewProject, 
        error_message: str, 
        db: Session
    ):
        """
        Отмечает генерацию как неудачную
        
        Args:
            project: Проект
            error_message: Сообщение об ошибке
            db: Сессия БД
        """
        project.generation_status = "failed"
        project.generation_completed_at = datetime.utcnow()
        project.generation_error = error_message
        db.commit()
        
        logger.error(f"Marked generation as failed for project {project.id}: {error_message}")
    
    def _get_fallback_questions_by_stage(self, stage_name: str) -> Dict:
        """
        Возвращает базовые вопросы в зависимости от этапа
        
        Args:
            stage_name: Название этапа
            
        Returns:
            Dict с базовыми вопросами
        """
        fallback_questions = {
            "hr_interview": {
                "interviewer": [
                    {
                        "question": "Расскажите о себе",
                        "answer": "Кратко представьте свой опыт, навыки и мотивацию"
                    },
                    {
                        "question": "Почему вы хотите работать в нашей компании?",
                        "answer": "Изучите компанию заранее и покажите genuine интерес"
                    },
                    {
                        "question": "Каковы ваши сильные и слабые стороны?",
                        "answer": "Будьте честны, но покажите работу над слабыми сторонами"
                    }
                ],
                "candidate": [
                    {
                        "question": "Какие возможности для развития есть в компании?",
                        "explanation": "Показывает долгосрочный интерес и амбиции"
                    },
                    {
                        "question": "Как выглядит типичный рабочий день?",
                        "explanation": "Поможет понять корпоративную культуру"
                    }
                ]
            },
            "technical_interview": {
                "interviewer": [
                    {
                        "question": "Опишите ваш опыт с основными технологиями",
                        "answer": "Подготовьте конкретные примеры проектов"
                    },
                    {
                        "question": "Как вы подходите к решению сложных задач?",
                        "answer": "Опишите свой процесс анализа и решения проблем"
                    }
                ],
                "candidate": [
                    {
                        "question": "Какие технологии использует команда?",
                        "explanation": "Важно понимать технический стек"
                    },
                    {
                        "question": "Как организованы процессы разработки?",
                        "explanation": "Поможет понять рабочие процессы"
                    }
                ]
            }
        }
        
        return fallback_questions.get(stage_name, {
            "interviewer": [
                {
                    "question": "Расскажите о своем опыте",
                    "answer": "Подготовьте структурированный рассказ о вашем опыте"
                }
            ],
            "candidate": [
                {
                    "question": "Как выглядит успех в этой роли?",
                    "explanation": "Поможет понять ожидания"
                }
            ]
        })
    
    async def regenerate_questions(self, project_id: int, force: bool = False) -> bool:
        """
        Принудительная регенерация вопросов для проекта
        МЕТОД ДЛЯ ОТЛАДКИ - не используется в продакшене
        
        Args:
            project_id: ID проекта
            force: Принудительная регенерация
            
        Returns:
            bool: True если регенерация запущена
        """
        logger.warning(f"DEBUG: Manual regeneration triggered for project {project_id}")
        
        db = next(get_db())
        
        try:
            project = db.query(InterviewProject).filter(
                InterviewProject.id == project_id
            ).first()
            
            if not project:
                return False
            
            # Проверяем, нужна ли регенерация
            if not force and project.generation_status == "in_progress":
                logger.info(f"Generation already in progress for project {project_id}")
                return False
            
            # Сбрасываем статус и запускаем заново
            project.generation_status = "pending"
            project.generation_started_at = None
            project.generation_completed_at = None
            project.generation_error = None
            project.generation_retry_count = 0
            db.commit()
            
            return await self.start_generation(project_id, db)
            
        except Exception as e:
            logger.error(f"Error regenerating questions for project {project_id}: {str(e)}")
            return False
        finally:
            db.close()


# Глобальный экземпляр сервиса
question_generation_service = QuestionGenerationService()
