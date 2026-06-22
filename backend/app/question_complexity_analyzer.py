import re
import logging
from typing import Optional
from enum import Enum

logger = logging.getLogger(__name__)

class ComplexityLevel(Enum):
    SIMPLE = "simple"
    MEDIUM = "medium" 
    COMPLEX = "complex"
    IMAGE = "image"  # Специальная категория для изображений

class QuestionComplexityAnalyzer:
    """
    Анализирует сложность вопросов для оптимального управления thinkingBudget в Gemini.
    
    Основные принципы:
    - Простые вопросы (приветствие, подтверждения) -> thinkingBudget = 0
    - Средние вопросы (общие вопросы об опыте) -> thinkingBudget = 2048  
    - Сложные вопросы (технические задачи, программирование) -> thinkingBudget = 8192
    - Изображения (скриншоты задач) -> thinkingBudget = 8192 (максимум)
    """
    
    # Простые вопросы - не требуют размышлений
    SIMPLE_PATTERNS = [
        r"\b(привет|здравствуй|здрасте|hi|hello)\b",
        r"\b(как дела|как поживаешь|как работа)\b",
        r"\b(готов|начнем|поехали|давай|стартуем)\b",
        r"\b(спасибо|благодарю|thanks|thx)\b",
        r"\b(понятно|ясно|хорошо|ок|окей|да|нет)\b",
        r"\b(конечно|возможно|может быть|наверное)\b",
        r"^(да|нет|возможно|может быть)[\.\!\?]?$",
        r"^.{1,10}$",  # Очень короткие ответы
        
        # Простые вопросительные конструкции (общие, без технического контекста)
        r"^(а|и|ну и|так|значит|то есть)\b",  # Короткие вводные
        r"^что[\?\!]?$",  # Просто "Что?"
        r"^кто[\?\!]?$",  # Просто "Кто?"
        r"^где[\?\!]?$",  # Просто "Где?"
        r"^когда[\?\!]?$", # Просто "Когда?"
        r"^как[\?\!]?$",   # Просто "Как?"
        r"^сколько[\?\!]?$", # Просто "Сколько?"
        r"^чей[\?\!]?$",   # Просто "Чей?"
        r"^а что[\?\!]?$",  # Только короткое "А что?"
        r"^(и что|ну что|так что)[\?\!]?$",  # Короткие уточнения
        r"^(а как|и как|ну как)[\?\!]?$",
        r"^(а где|и где|ну где)[\?\!]?$",
        r"^(а когда|и когда)[\?\!]?$",
        r"^(а кто|и кто)[\?\!]?$",
    ]
    
    # Средние вопросы - базовые интервью вопросы
    MEDIUM_PATTERNS = [
        r"\b(расскажи о себе|расскажите о себе)\b",
        r"\b(опыт работы|рабочий опыт|трудовой опыт)\b",
        r"\b(навыки|умения|компетенции)\b",
        r"\b(проекты|достижения|успехи)\b",
        r"\b(команда|коллеги|коллектив)\b",
        r"\b(почему|зачем|как считаешь|что думаешь)\b",
        r"\b(мотивация|цели|планы)\b",
        r"\b(сильные стороны|слабые стороны)\b",
        r"\b(образование|университет|курсы)\b",
        r"\b(интересы|хобби|увлечения)\b",
        
        # Средние вопросительные конструкции - общие вопросы об опыте, мотивации, планах
        r"\b(что .*опыт|что .*работа|что .*проект)\b",  # "Что за опыт", "Что за работа"
        r"\b(кто .*команда|кто .*коллеги|кто .*руководитель)\b",
        r"\b(где .*работал|где .*учился|где .*жил)\b",
        r"\b(когда .*начал|когда .*закончил|когда .*планируешь)\b",
        r"\b(почему .*выбрал|почему .*решил|почему .*хочешь)\b",
        r"\b(зачем .*нужно|зачем .*хочешь|с какой целью)\b",
        r"\b(как .*пришел|как .*узнал|как .*развиваешься)\b",
        r"\b(какой .*опыт|какой .*проект|какие .*планы)\b",
        r"\b(сколько .*лет|сколько .*времени|сколько .*опыта)\b",
        r"\b(откуда .*узнал|откуда .*информация)\b",
        r"\b(про .*опыт|про .*работу|про .*образование)\b",
        r"\b(у .*есть|у .*был|у .*планы)\b",
        r"\b(с .*работал|с .*сталкивался)\b",
        r"\b(о .*мечтах|о .*планах|о .*целях)\b",
        r"\b(в .*компании|в .*университете|в .*проекте)\b",
        r"\b(для .*карьеры|для .*развития|для .*будущего)\b",
        
        # Гипотетические вопросы о карьере и мотивации
        r"\b(а если .*предложат|а если .*возможность|а если .*работа)\b",
        r"\b(а вдруг .*не получится|а вдруг .*проблемы|а вдруг .*откажут)\b",
        r"\b(а может .*лучше|а может .*стоит|а может .*попробовать)\b",
        r"\b(а что если .*карьера|а что если .*работа|а что если .*позиция)\b",
        r"\b(а что если .*предложат|а что если .*возможность)\b",  # Специально для нашего теста
    ]
    
    # Сложные вопросы - требуют максимального thinking
    COMPLEX_PATTERNS = [
        r"\b(алгоритм|алгоритмы|algorithm)\b",
        r"\b(код|программирование|coding|programming)\b",
        r"\b(архитектура|система|системы|architecture)\b",
        r"\b(база данных|database|sql|nosql)\b",
        r"\b(задача|проблема|решение|problem|solution)\b",
        r"\b(оптимизация|производительность|performance)\b",
        r"\b(структуры данных|data structures)\b",
        r"\b(сложность|complexity|big o)\b",
        r"\b(паттерн|pattern|шаблон)\b",
        r"\b(api|интерфейс|interface)\b",
        r"\b(фреймворк|framework|библиотека|library)\b",
        r"\b(тестирование|testing|unit test)\b",
        r"\b(debugging|отладка|багги|bug)\b",
        r"\b(refactoring|рефакторинг)\b",
        r"\b(solid|принципы программирования)\b",
        r"\b(микросервисы|microservices)\b",
        r"\b(docker|kubernetes|контейнер)\b",
        r"\b(git|версионирование|version control)\b",
        r"\b(ci/cd|деплой|deploy)\b",
        r"\b(безопасность|security|уязвимость)\b",
        r"напиши код|написать код|реализуй|implement",
        r"объясни как работает|explain how",
        r"какая сложность|what complexity",
        
        # Сложные технические вопросительные конструкции
        r"\b(что .*алгоритм|что .*код|что .*архитектура)\b",
        r"\b(что .*база данных|что .*sql|что .*api)\b",
        r"\b(что .*framework|что .*библиотека|что .*паттерн)\b",
        r"\b(кто .*разработчик|кто .*архитектор|кто .*тестировщик)\b",
        r"\b(где .*ошибка|где .*баг|где .*проблема)\b",
        r"\b(где .*код|где .*логика|где .*данные)\b",
        r"\b(когда .*выполняется|когда .*происходит|когда .*вызывается)\b",
        r"\b(почему .*не работает|почему .*ошибка|почему .*медленно)\b",
        r"\b(почему .*выбрали|почему .*используете) .*(технологию|фреймворк|библиотеку|паттерн)\b",
        r"\b(зачем .*нужен|зачем .*использовать) .*(паттерн|алгоритм|структура)\b",
        r"\b(как .*работает|как .*устроен|как .*реализован) .*(алгоритм|система|код|база)\b",
        r"\b(как .*оптимизировать|как .*улучшить|как .*ускорить)\b",
        r"\b(как .*тестировать|как .*отлаживать|как .*рефакторить)\b",
        r"\b(какой .*алгоритм|какой .*паттерн|какой .*подход)\b",
        r"\b(какая .*сложность|какая .*архитектура|какая .*структура)\b",
        r"\b(сколько .*памяти|сколько .*времени|сколько .*операций)\b",
        r"\b(откуда .*данные|откуда .*ошибка|откуда .*проблема)\b",
        r"\b(про .*алгоритм|про .*код|про .*архитектуру)\b",
        r"\b(про .*базу данных|про .*api|про .*фреймворк)\b",
        r"\b(у .*есть ошибка|у .*проблема|у .*баг)\b",
        r"\b(с .*алгоритмом|с .*кодом|с .*системой)\b",
        r"\b(о .*архитектуре|о .*производительности|о .*оптимизации)\b",
        r"\b(в .*коде|в .*системе|в .*алгоритме)\b",
        r"\b(для .*оптимизации|для .*производительности|для .*масштабирования)\b",
        
        # Сложные гипотетические технические вопросы
        r"\b(а если .*нагрузка|а если .*масштаб|а если .*данных много)\b",
        r"\b(а вдруг .*упадет|а вдруг .*не выдержит|а вдруг .*сломается)\b",
        r"\b(а может .*другой алгоритм|а может .*другой подход)\b",
        r"\b(а что если .*миллион|а что если .*терабайт|а что если .*нагрузка)\b",
        r"\b(а что если .*рефакторить|а что если .*переписать)\b",
    ]
    
    def __init__(self):
        # Компилируем регексы для производительности
        self.simple_regex = [re.compile(pattern, re.IGNORECASE) for pattern in self.SIMPLE_PATTERNS]
        self.medium_regex = [re.compile(pattern, re.IGNORECASE) for pattern in self.MEDIUM_PATTERNS]
        self.complex_regex = [re.compile(pattern, re.IGNORECASE) for pattern in self.COMPLEX_PATTERNS]
    
    def analyze_complexity(self, message: str, has_image: bool = False) -> ComplexityLevel:
        """Анализирует сложность вопроса"""
        
        # Изображения всегда сложные (скриншоты задач)
        if has_image:
            logger.info(f"Question classified as IMAGE (has image attachment)")
            return ComplexityLevel.IMAGE
        
        if not message or len(message.strip()) == 0:
            return ComplexityLevel.SIMPLE
            
        message_clean = message.strip().lower()
        
        # ВАЖНО: Проверяем сложные паттерны ПЕРВЫМИ (наивысший приоритет)
        for regex in self.complex_regex:
            if regex.search(message_clean):
                logger.info(f"Question classified as COMPLEX: pattern matched in '{message[:50]}...'")
                return ComplexityLevel.COMPLEX
        
        # Затем проверяем средние паттерны (включая "а что если")
        for regex in self.medium_regex:
            if regex.search(message_clean):
                logger.info(f"Question classified as MEDIUM: pattern matched in '{message[:50]}...'")
                return ComplexityLevel.MEDIUM
        
        # В последнюю очередь проверяем простые паттерны
        for regex in self.simple_regex:
            if regex.search(message_clean):
                logger.info(f"Question classified as SIMPLE: pattern matched in '{message[:50]}...'")
                return ComplexityLevel.SIMPLE
        
        # По умолчанию - средняя сложность
        logger.info(f"Question classified as MEDIUM (default): '{message[:50]}...'")
        return ComplexityLevel.MEDIUM
    
    def get_thinking_budget(self, message: str, has_image: bool = False) -> int:
        """Возвращает оптимальный thinkingBudget для Gemini 2.5 Flash"""
        
        complexity = self.analyze_complexity(message, has_image)
        
        thinking_budgets = {
            ComplexityLevel.SIMPLE: 0,      # Отключаем thinking для простых вопросов
            ComplexityLevel.MEDIUM: 2048,   # Умеренное thinking для обычных вопросов  
            ComplexityLevel.COMPLEX: 8192,  # Максимальное thinking для сложных задач
            ComplexityLevel.IMAGE: 8192,    # Максимальное thinking для изображений
        }
        
        budget = thinking_budgets[complexity]
        logger.info(f"Thinking budget selected: {budget} for complexity: {complexity.value}")
        
        return budget
    
    def get_adaptive_budget(self, message: str, has_image: bool = False, 
                           conversation_length: int = 0) -> int:
        """
        Адаптивный thinking budget с учетом длины разговора
        В длинных беседах можем немного снижать thinking для экономии
        """
        base_budget = self.get_thinking_budget(message, has_image)
        
        # В длинных беседах снижаем thinking для простых и средних вопросов
        if conversation_length > 10:
            if base_budget == 2048:  # MEDIUM
                base_budget = 1024
                logger.info(f"Reduced thinking budget to {base_budget} due to long conversation")
            elif base_budget == 0:  # SIMPLE остается 0
                pass
            # COMPLEX и IMAGE оставляем без изменений
        
        return base_budget
