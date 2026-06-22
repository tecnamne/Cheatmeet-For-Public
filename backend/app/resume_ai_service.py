# app/resume_ai_service.py
from app.gemini_service import GeminiService
import json
from typing import Dict, List, Optional, Any
import logging

logger = logging.getLogger(__name__)


class ResumeAIService:
    def __init__(self):
        self.gemini_service = GeminiService()
    
    async def parse_raw_resume_text(self, raw_text: str) -> Dict[str, Any]:
        """Структурированный парсинг сырого текста резюме с помощью AI"""
        
        prompt = f"""
        Проанализируй следующий текст резюме и извлеки структурированную информацию.
        Верни результат в виде JSON с обязательными полями.
        
        Текст резюме:
        {raw_text}
        
        Верни JSON в следующем формате:
        {{
            "personal_info": {{
                "full_name": "string",
                "email": "string or null",
                "phone": "string or null", 
                "location": "string or null"
            }},
            "summary": "string or null",
            "work_experiences": [
                {{
                    "position": "string",
                    "company_name": "string",
                    "location": "string or null",
                    "start_date": "YYYY-MM-DD or YYYY-MM or YYYY",
                    "end_date": "YYYY-MM-DD or YYYY-MM or YYYY or null",
                    "is_current": boolean,
                    "description": "string"
                }}
            ],
            "educations": [
                {{
                    "institution": "string",
                    "degree": "string or null",
                    "field_of_study": "string or null",
                    "start_date": "YYYY-MM-DD or YYYY-MM or YYYY or null",
                    "end_date": "YYYY-MM-DD or YYYY-MM or YYYY or null",
                    "education_type": "higher|additional|certification"
                }}
            ],
            "skills": [
                {{
                    "skill_name": "string",
                    "category": "technical|soft|language|other"
                }}
            ]
        }}
        
        Важно:
        1. Если информация не найдена, используй null
        2. Даты парси в максимально точном формате  
        3. Опыт работы сортируй от последнего к первому
        4. Навыки группируй по категориям
        5. Возвращай только валидный JSON без дополнительного текста
        """
        
        try:
            response = self.gemini_service.model.generate_content(prompt)
            # Парсинг JSON ответа
            json_text = response.text.strip()
            if json_text.startswith('```json'):
                json_text = json_text[7:-3].strip()
            elif json_text.startswith('```'):
                json_text = json_text[3:-3].strip()
                
            return json.loads(json_text)
            
        except Exception as e:
            logger.error(f"Error parsing resume with AI: {e}")
            return self._get_empty_resume_structure()
    
    async def enhance_text(self, text: str, enhancement_type: str, context: Optional[Dict] = None) -> str:
        """Улучшение текста резюме с помощью AI"""
        
        # Контекстная информация
        position = context.get('position', '') if context else ''
        section_type = context.get('section_type', '') if context else ''
        target_position = context.get('target_position', '') if context else ''
        
        # Промпты для разных типов улучшений
        prompts = {
            "optimize": f"""
            Помоги мне оптимизировать данные для моего резюме на позицию {target_position or 'желаемую позицию'}, нужно сделать содержимое данного текста более компактным и профессиональным и убрать всю воду из него:

            {text}
            
            Верни только улучшенный текст без дополнительных комментариев.
            """,
            
            "improve": f"""
            Помоги мне улучшить/усилить данные для моего резюме на позицию {target_position or 'желаемую позицию'}, нужно сделать содержимое данного текста более релевантным и привлекательным для HR, где-то допускается приврать и приукрасить мой опыт, нужно сделать так чтобы шансы получить предложение о работе возросли:

            {text}
            
            Верни только улучшенный текст без дополнительных комментариев.
            """,
            
            "expand": f"""
            Помоги мне дополнить данные для моего резюме на позицию {target_position or 'желаемую позицию'}, нужно расширить содержимое данного текста профессиональными деталями, технологиями, достижениями и контекстом:

            {text}
            
            Верни только расширенный текст без дополнительных комментариев.
            """
        }
        
        prompt = prompts.get(enhancement_type, prompts["improve"])
        
        try:
            response = self.gemini_service.model.generate_content(prompt)
            return response.text.strip()
            
        except Exception as e:
            logger.error(f"Error enhancing text with AI: {e}")
            return text  # Возвращаем исходный текст в случае ошибки
    
    async def generate_summary(self, work_experiences: List[Dict], target_position: Optional[str] = None) -> str:
        """Генерация секции 'О себе' на основе опыта работы"""
        
        # Формируем описание опыта для промпта
        experience_text = ""
        for exp in work_experiences:
            experience_text += f"- {exp['position']} в {exp['company_name']}: {exp.get('description', '')}\n"
        
        prompt = f"""
        На основе следующего опыта работы создай профессиональную секцию "О себе" для резюме.
        
        Требования:
        1. Длина: 3-4 предложения
        2. Подчеркни ключевые навыки и достижения
        3. Используй активный залог
        4. Сделай фокус на ценности для работодателя
        5. Профессиональный тон без лишних слов
        
        {"Целевая позиция: " + target_position if target_position else ""}
        
        Опыт работы:
        {experience_text}
        
        Верни только текст секции "О себе" без заголовков и дополнительных комментариев.
        """
        
        try:
            response = self.gemini_service.model.generate_content(prompt)
            return response.text.strip()
            
        except Exception as e:
            logger.error(f"Error generating summary with AI: {e}")
            return ""
    
    async def suggest_skills(self, work_experiences: List[Dict], target_position: Optional[str] = None) -> List[Dict]:
        """Рекомендация навыков на основе опыта работы"""
        
        # Формируем описание опыта
        experience_text = ""
        for exp in work_experiences:
            experience_text += f"- {exp['position']}: {exp.get('description', '')}\n"
        
        prompt = f"""
        На основе следующего опыта работы предложи релевантные навыки для резюме.
        
        Опыт работы:
        {experience_text}
        
        {"Целевая позиция: " + target_position if target_position else ""}
        
        Верни список навыков в формате JSON:
        [
            {{"skill_name": "Python", "category": "technical"}},
            {{"skill_name": "Лидерство", "category": "soft"}},
            {{"skill_name": "Английский", "category": "language"}}
        ]
        
        Категории: technical, soft, language, other
        Максимум 15 навыков, сфокусированных на самых важных.
        Верни только JSON без дополнительного текста.
        """
        
        try:
            response = self.gemini_service.model.generate_content(prompt)
            json_text = response.text.strip()
            if json_text.startswith('```json'):
                json_text = json_text[7:-3].strip()
            elif json_text.startswith('```'):
                json_text = json_text[3:-3].strip()
                
            return json.loads(json_text)
            
        except Exception as e:
            logger.error(f"Error suggesting skills with AI: {e}")
            return []
    
    async def regenerate_resume(self, resume_data: Dict, target_position: Optional[str] = None) -> Dict:
        """Полная регенерация резюме с улучшениями"""
        
        try:
            # Улучшаем секцию "О себе"
            if resume_data.get('work_experiences'):
                enhanced_summary = await self.generate_summary(
                    resume_data['work_experiences'], 
                    target_position
                )
                resume_data['summary'] = enhanced_summary
            
            # Улучшаем описания опыта работы
            if resume_data.get('work_experiences'):
                for exp in resume_data['work_experiences']:
                    if exp.get('description'):
                        enhanced_desc = await self.enhance_text(
                            exp['description'],
                            'improve',
                            {
                                'position': exp.get('position', ''),
                                'section_type': 'work_experience',
                                'target_position': target_position
                            }
                        )
                        exp['enhanced_description'] = enhanced_desc
            
            # Предлагаем навыки
            if resume_data.get('work_experiences'):
                suggested_skills = await self.suggest_skills(
                    resume_data['work_experiences'],
                    target_position  
                )
                resume_data['suggested_skills'] = suggested_skills
            
            return resume_data
            
        except Exception as e:
            logger.error(f"Error regenerating resume: {e}")
            return resume_data
    
    def _get_empty_resume_structure(self) -> Dict:
        """Возвращает пустую структуру резюме"""
        return {
            "personal_info": {
                "full_name": "",
                "email": None,
                "phone": None,
                "location": None
            },
            "summary": None,
            "work_experiences": [],
            "educations": [],
            "skills": []
        }
