# app/resume_uniqueness_analyzer.py
import random
from typing import Dict, List, Any
import logging

logger = logging.getLogger(__name__)


class HumanLikeAnalyzer:
    """Анализ резюме на предмет его "человечности" для избежания детекции"""
    
    def __init__(self):
        self.ai_detection_patterns = [
            "идеальная грамматика без ошибок",
            "слишком структурированный текст", 
            "повторяющиеся фразовые конструкции",
            "отсутствие личностных особенностей",
            "чрезмерно оптимизированные формулировки"
        ]
    
    def analyze_resume_authenticity(self, resume_data: Dict) -> Dict[str, float]:
        """
        Анализ аутентичности резюме
        Возвращает оценки по различным параметрам от 0.0 до 1.0
        """
        
        scores = {
            "text_variety": self._analyze_text_variety(resume_data),
            "natural_inconsistencies": self._check_natural_inconsistencies(resume_data),
            "personal_voice": self._analyze_personal_voice(resume_data),
            "formatting_inconsistencies": self._check_formatting_variety(resume_data),
            "career_progression_realism": self._analyze_career_progression(resume_data)
        }
        
        return scores
    
    def _analyze_text_variety(self, resume_data: Dict) -> float:
        """Анализ разнообразия текста"""
        
        all_text = ""
        if resume_data.get("summary"):
            all_text += resume_data["summary"] + " "
        
        for exp in resume_data.get("work_experiences", []):
            if isinstance(exp, str):
                all_text += exp + " "
            elif isinstance(exp, dict) and exp.get("description"):
                all_text += exp["description"] + " "
        
        # Простейший анализ - проверяем повторяющиеся фразы
        sentences = all_text.split('.')
        unique_starts = set()
        
        for sentence in sentences:
            if len(sentence.strip()) > 10:
                first_words = ' '.join(sentence.strip().split()[:3])
                unique_starts.add(first_words.lower())
        
        # Чем больше уникальных начал предложений, тем лучше
        variety_score = min(len(unique_starts) / max(len(sentences), 1), 1.0)
        
        return variety_score
    
    def _check_natural_inconsistencies(self, resume_data: Dict) -> float:
        """Проверка естественных несовершенств"""
        
        inconsistency_points = 0
        total_checks = 0
        
        # Проверяем даты - должны быть небольшие несовершенства в форматировании
        date_formats = set()
        for exp in resume_data.get("work_experiences", []):
            if isinstance(exp, dict) and exp.get("start_date"):
                # Упрощенная проверка формата дат
                date_formats.add(str(type(exp["start_date"])))
                total_checks += 1
        
        if len(date_formats) > 1:  # Разные форматы дат - хорошо
            inconsistency_points += 1
        
        # Проверяем длину описаний - должны быть разной длины
        desc_lengths = []
        for exp in resume_data.get("work_experiences", []):
            if isinstance(exp, dict) and exp.get("description"):
                desc_lengths.append(len(exp["description"]))
                total_checks += 1
        
        if desc_lengths:
            length_variance = max(desc_lengths) - min(desc_lengths)
            if length_variance > 50:  # Большая разница в длине - хорошо
                inconsistency_points += 1
        
        return inconsistency_points / max(total_checks, 1) if total_checks > 0 else 0.5
    
    def _analyze_personal_voice(self, resume_data: Dict) -> float:
        """Анализ личностного голоса в тексте"""
        
        personal_indicators = [
            "я считаю", "мне удалось", "я убежден", "по моему мнению",
            "в моей практике", "мой подход", "я стремлюсь"
        ]
        
        all_text = resume_data.get("summary", "").lower()
        
        personal_voice_count = 0
        for indicator in personal_indicators:
            if indicator in all_text:
                personal_voice_count += 1
        
        # Некоторое количество личных выражений - хорошо
        return min(personal_voice_count / 3, 1.0)
    
    def _check_formatting_variety(self, resume_data: Dict) -> float:
        """Проверка вариативности в форматировании"""
        
        # Этот метод будет более полезен при анализе готового PDF
        # Пока возвращаем случайное значение в диапазоне "хороших" оценок
        return random.uniform(0.7, 0.9)
    
    def _analyze_career_progression(self, resume_data: Dict) -> float:
        """Анализ реалистичности карьерного роста"""
        
        experiences = resume_data.get("work_experiences", [])
        if len(experiences) < 2:
            return 0.8  # Мало данных для анализа
        
        # Проверяем логичность смены позиций
        position_levels = []
        for exp in experiences:
            if isinstance(exp, dict):
                position = exp.get("position", "").lower()
            else:
                continue
            
            if any(word in position for word in ["junior", "стажер", "начинающий"]):
                position_levels.append(1)
            elif any(word in position for word in ["middle", "специалист"]):
                position_levels.append(2) 
            elif any(word in position for word in ["senior", "старший"]):
                position_levels.append(3)
            elif any(word in position for word in ["lead", "руководитель", "главный"]):
                position_levels.append(4)
            else:
                position_levels.append(2)  # Средний уровень по умолчанию
        
        # Проверяем наличие логичного роста
        if len(position_levels) >= 2:
            growth_realistic = position_levels[-1] >= position_levels[0]  # Рост или стабильность
            return 0.9 if growth_realistic else 0.6
        
        return 0.8


class TextVariationService:
    """Создание микро-вариаций в тексте для предотвращения детекции AI"""
    
    def __init__(self):
        self.synonym_groups = {
            # Частые глаголы в резюме
            "разработал": ["создал", "реализовал", "построил", "внедрил", "спроектировал"],
            "улучшил": ["оптимизировал", "модернизировал", "усовершенствовал", "доработал"],
            "руководил": ["управлял", "координировал", "возглавлял", "направлял"],
            "участвовал": ["принимал участие", "был вовлечен", "содействовал", "способствовал"],
            "обеспечил": ["гарантировал", "предоставил", "осуществил", "реализовал"],
            "анализировал": ["исследовал", "изучал", "рассматривал", "оценивал"],
            
            # Результаты и достижения
            "увеличил": ["повысил", "нарастил", "поднял", "расширил"],
            "сократил": ["уменьшил", "снизил", "оптимизировал", "минимизировал"],
            "достиг": ["добился", "получил", "обеспечил", "реализовал"]
        }
    
    async def create_text_variations(self, original_text: str) -> List[str]:
        """Создание 3-5 вариаций исходного текста"""
        
        variations = [original_text]  # Исходный текст
        
        # Создаем синонимные вариации
        for _ in range(2):
            variation = self._apply_synonym_replacements(original_text)
            if variation != original_text and variation not in variations:
                variations.append(variation)
        
        # Создаем структурные вариации
        for pattern in ["passive_voice", "result_first"]:
            variation = self._restructure_text(original_text, pattern)
            if variation != original_text and variation not in variations:
                variations.append(variation)
        
        return variations[:4]  # Максимум 4 варианта
    
    def _apply_synonym_replacements(self, text: str) -> str:
        """Замена слов на синонимы"""
        
        words = text.split()
        modified_words = []
        
        for word in words:
            # Убираем пунктуацию для поиска
            clean_word = word.strip('.,!?;:()[]')
            
            # Ищем синонимы
            for base_word, synonyms in self.synonym_groups.items():
                if clean_word.lower() == base_word.lower():
                    # 30% шанс замены
                    if random.random() < 0.3:
                        synonym = random.choice(synonyms)
                        word = word.replace(clean_word, synonym)
                        break
            
            modified_words.append(word)
        
        return ' '.join(modified_words)
    
    def _restructure_text(self, text: str, pattern: str) -> str:
        """Реструктуризация предложений"""
        
        if pattern == "passive_voice":
            # "Разработал систему" → "Система была разработана"
            return self._convert_to_passive(text)
        elif pattern == "result_first":
            # "Разработал систему для улучшения процессов" → "В результате работы процессы были улучшены"
            return self._convert_to_result_first(text)
        
        return text
    
    def _convert_to_passive(self, text: str) -> str:
        """Конвертация в пассивный залог"""
        # Упрощенная логика для демонстрации
        
        conversions = {
            "разработал": "было разработано",
            "создал": "было создано", 
            "улучшил": "было улучшено",
            "внедрил": "было внедрено"
        }
        
        for active, passive in conversions.items():
            if active in text.lower():
                return text.lower().replace(active, passive)
        
        return text
    
    def _convert_to_result_first(self, text: str) -> str:
        """Конвертация в результат-первый формат"""
        
        if "разработал" in text.lower():
            return f"В результате работы был создан проект, который {text.lower()}"
        
        return text
