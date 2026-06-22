# app/resume_design_service.py
import random
import json
from typing import Dict, Any, List
from dataclasses import dataclass
from app.gemini_service import GeminiService
import logging

logger = logging.getLogger(__name__)


@dataclass
class ResumeDesignConfig:
    template_id: str
    color_scheme: Dict[str, str]
    font_combination: Dict[str, str]
    layout_config: Dict[str, Any]
    section_styling: Dict[str, Any]
    spacing_rules: Dict[str, str]
    unique_elements: List[str]


class ResumeDesignService:
    def __init__(self):
        self.gemini_service = GeminiService()
        
    async def generate_unique_design(self, user_data: Dict, target_position: str) -> ResumeDesignConfig:
        """
        Генерация уникального дизайна резюме на основе:
        1. Профессиональной области
        2. Уровня позиции (Junior/Middle/Senior/Lead)
        3. Индустрии (IT/Finance/Marketing/etc)
        """
        
        # Определяем контекст для дизайна
        industry = self._detect_industry(target_position)
        seniority = self._detect_seniority_level(target_position, user_data)
        
        # AI генерирует рекомендации по стилю
        design_prompt = f"""
        Создай уникальную концепцию дизайна резюме для позиции {target_position}.
        
        Контекст:
        - Индустрия: {industry}
        - Уровень: {seniority}
        - Опыт работы: {len(user_data.get('work_experiences', []))} позиций
        
        Верни JSON с рекомендациями:
        {{
            "color_mood": "professional/creative/conservative/modern",
            "layout_style": "minimal/structured/dynamic/classic",
            "visual_weight": "light/medium/bold",
            "personality": "serious/approachable/innovative/reliable",
            "industry_specific_elements": ["список специфичных для индустрии элементов"]
        }}
        """
        
        try:
            response = self.gemini_service.model.generate_content(design_prompt)
            json_text = response.text.strip()
            if json_text.startswith('```json'):
                json_text = json_text[7:-3].strip()
            elif json_text.startswith('```'):
                json_text = json_text[3:-3].strip()
            
            ai_recommendations = json.loads(json_text)
        except Exception as e:
            logger.warning(f"AI design recommendations failed: {e}")
            ai_recommendations = self._get_fallback_recommendations(industry, seniority)
        
        # Генерируем уникальную конфигурацию
        return self._build_design_config(ai_recommendations, user_data)
    
    def _build_design_config(self, ai_recs: Dict, user_data: Dict) -> ResumeDesignConfig:
        """Построение конфигурации дизайна на основе AI рекомендаций"""
        
        # Выбираем базовый шаблон
        template = self._select_template(ai_recs.get("layout_style", "structured"))
        
        # Генерируем цветовую схему
        colors = self._generate_color_scheme(ai_recs.get("color_mood", "professional"))
        
        # Подбираем шрифты
        fonts = self._select_fonts(ai_recs.get("personality", "reliable"))
        
        # Создаем уникальные элементы
        unique_elements = self._generate_unique_elements(ai_recs, user_data)
        
        # Настраиваем spacing
        spacing = self._calculate_spacing(ai_recs.get("visual_weight", "medium"), len(user_data.get('work_experiences', [])))
        
        return ResumeDesignConfig(
            template_id=template["id"],
            color_scheme=colors,
            font_combination=fonts,
            layout_config=template["layout"],
            section_styling=unique_elements["section_styles"],
            spacing_rules=spacing,
            unique_elements=unique_elements["elements"]
        )
    
    def _generate_color_scheme(self, mood: str) -> Dict[str, str]:
        """Генерация цветовой схемы на основе настроения"""
        
        # Базовые палитры для разных настроений
        palettes = {
            "professional": [
                {"primary": "#2C3E50", "accent": "#3498DB", "secondary": "#95A5A6"},
                {"primary": "#34495E", "accent": "#1ABC9C", "secondary": "#BDC3C7"},
                {"primary": "#8E44AD", "accent": "#9B59B6", "secondary": "#D7DBDD"}
            ],
            "creative": [
                {"primary": "#E74C3C", "accent": "#F39C12", "secondary": "#F4D03F"},
                {"primary": "#16A085", "accent": "#27AE60", "secondary": "#A9DFBF"},
                {"primary": "#8E44AD", "accent": "#AF7AC5", "secondary": "#D7BDE2"}
            ],
            "conservative": [
                {"primary": "#2C3E50", "accent": "#5D6D7E", "secondary": "#AEB6BF"},
                {"primary": "#1B2631", "accent": "#34495E", "secondary": "#85929E"},
                {"primary": "#212F3D", "accent": "#2E4057", "secondary": "#85C1E9"}
            ],
            "modern": [
                {"primary": "#FF6B6B", "accent": "#4ECDC4", "secondary": "#45B7D1"},
                {"primary": "#96CEB4", "accent": "#FFEAA7", "secondary": "#DDA0DD"},
                {"primary": "#FF7675", "accent": "#74B9FF", "secondary": "#A29BFE"}
            ]
        }
        
        # Выбираем случайную палитру из подходящих
        selected_palette = random.choice(palettes.get(mood, palettes["professional"]))
        
        # Добавляем дополнительные цвета
        return {
            **selected_palette,
            "text_primary": "#2C3E50",
            "text_secondary": "#5D6D7E", 
            "background": "#FFFFFF",
            "background_alt": "#F8F9FA",
            "border": "#E5E5E5"
        }
    
    def _select_fonts(self, personality: str) -> Dict[str, str]:
        """Подбор шрифтов под личность"""
        
        font_combinations = {
            "serious": [
                {"heading": "Merriweather", "body": "Source Sans Pro", "accent": "Roboto"},
                {"heading": "Playfair Display", "body": "Open Sans", "accent": "Lato"},
            ],
            "approachable": [
                {"heading": "Poppins", "body": "Inter", "accent": "Nunito Sans"},
                {"heading": "Montserrat", "body": "Rubik", "accent": "Work Sans"},
            ],
            "innovative": [
                {"heading": "Space Grotesk", "body": "IBM Plex Sans", "accent": "JetBrains Mono"},
                {"heading": "Epilogue", "body": "Inter", "accent": "Fira Code"},
            ],
            "reliable": [
                {"heading": "Roboto Slab", "body": "Roboto", "accent": "Open Sans"},
                {"heading": "Source Serif Pro", "body": "Source Sans Pro", "accent": "Lato"},
            ]
        }
        
        return random.choice(font_combinations.get(personality, font_combinations["reliable"]))
    
    def _generate_unique_elements(self, ai_recs: Dict, user_data: Dict) -> Dict[str, Any]:
        """Генерация уникальных визуальных элементов"""
        
        elements = []
        section_styles = {}
        
        # Уникальные разделители секций
        divider_styles = [
            "gradient_line", "dotted_pattern", "geometric_shape",
            "minimal_line", "double_line", "colored_bullet"
        ]
        elements.append(random.choice(divider_styles))
        
        # Стиль заголовков секций
        heading_styles = [
            {"style": "underlined", "decoration": "accent_color"},
            {"style": "boxed", "decoration": "background_highlight"},
            {"style": "left_border", "decoration": "thick_accent_line"},
            {"style": "centered", "decoration": "small_caps"},
            {"style": "icon_prefixed", "decoration": "professional_icons"}
        ]
        section_styles["section_headers"] = random.choice(heading_styles)
        
        # Стиль дат
        date_formats = [
            {"format": "MM/YYYY - MM/YYYY", "style": "right_aligned"},
            {"format": "Month YYYY - Month YYYY", "style": "italic_secondary"},
            {"format": "YYYY.MM - YYYY.MM", "style": "small_caps"},
            {"format": "MM/YY - MM/YY", "style": "bold_accent"}
        ]
        section_styles["dates"] = random.choice(date_formats)
        
        # Уникальные акценты для навыков
        skill_styles = [
            {"type": "progress_bars", "color": "accent"},
            {"type": "tag_pills", "color": "gradient"},
            {"type": "simple_list", "separator": "bullet"},
            {"type": "grouped_categories", "highlight": "background"}
        ]
        section_styles["skills"] = random.choice(skill_styles)
        
        return {
            "elements": elements,
            "section_styles": section_styles
        }
    
    def _calculate_spacing(self, visual_weight: str, experience_count: int) -> Dict[str, str]:
        """Расчет spacing на основе веса и количества контента"""
        
        base_spacing = {
            "light": {"section_gap": "24px", "item_gap": "16px", "line_height": "1.6"},
            "medium": {"section_gap": "32px", "item_gap": "20px", "line_height": "1.5"},
            "bold": {"section_gap": "40px", "item_gap": "24px", "line_height": "1.4"}
        }
        
        spacing = base_spacing.get(visual_weight, base_spacing["medium"])
        
        # Адаптируем под количество контента
        if experience_count > 4:  # Много опыта - сжимаем
            spacing["section_gap"] = str(int(spacing["section_gap"][:-2]) * 0.8) + "px"
        elif experience_count < 2:  # Мало опыта - увеличиваем
            spacing["section_gap"] = str(int(spacing["section_gap"][:-2]) * 1.3) + "px"
        
        return spacing
    
    def _detect_industry(self, target_position: str) -> str:
        """Определение индустрии по названию позиции"""
        position_lower = target_position.lower()
        
        if any(word in position_lower for word in ['python', 'java', 'react', 'frontend', 'backend', 'fullstack', 'devops', 'qa']):
            return "IT"
        elif any(word in position_lower for word in ['manager', 'director', 'analyst', 'consultant']):
            return "Business"  
        elif any(word in position_lower for word in ['designer', 'creative', 'marketing', 'content']):
            return "Creative"
        elif any(word in position_lower for word in ['finance', 'accounting', 'controller', 'audit']):
            return "Finance"
        else:
            return "General"
    
    def _detect_seniority_level(self, target_position: str, user_data: Dict) -> str:
        """Определение уровня сеньорности"""
        position_lower = target_position.lower()
        experience_count = len(user_data.get('work_experiences', []))
        
        if any(word in position_lower for word in ['junior', 'стажер', 'начинающий']):
            return "Junior"
        elif any(word in position_lower for word in ['senior', 'lead', 'principal', 'руководитель']):
            return "Senior"
        elif any(word in position_lower for word in ['director', 'head', 'директор', 'начальник']):
            return "Executive"
        elif experience_count >= 3:
            return "Middle"
        else:
            return "Junior"
    
    def _select_template(self, layout_style: str) -> Dict[str, Any]:
        """Выбор шаблона по стилю"""
        
        templates = {
            "minimal": {
                "id": "minimal_modern",
                "layout": {
                    "columns": 1,
                    "header_style": "clean",
                    "section_spacing": "generous",
                    "visual_elements": "minimal"
                }
            },
            "structured": {
                "id": "two_column_structured", 
                "layout": {
                    "columns": 2,
                    "header_style": "professional",
                    "section_spacing": "compact",
                    "visual_elements": "professional"
                }
            },
            "dynamic": {
                "id": "creative_dynamic",
                "layout": {
                    "columns": "mixed",
                    "header_style": "creative",
                    "section_spacing": "varied", 
                    "visual_elements": "accent_heavy"
                }
            },
            "classic": {
                "id": "traditional_classic",
                "layout": {
                    "columns": 1,
                    "header_style": "traditional",
                    "section_spacing": "standard",
                    "visual_elements": "conservative"
                }
            }
        }
        
        return templates.get(layout_style, templates["structured"])
    
    def _get_fallback_recommendations(self, industry: str, seniority: str) -> Dict[str, str]:
        """Резервные рекомендации при сбое AI"""
        
        fallback_by_industry = {
            "IT": {
                "color_mood": "modern",
                "layout_style": "structured",
                "visual_weight": "medium",
                "personality": "innovative"
            },
            "Business": {
                "color_mood": "professional",
                "layout_style": "classic",
                "visual_weight": "medium",
                "personality": "reliable"
            },
            "Creative": {
                "color_mood": "creative",
                "layout_style": "dynamic",
                "visual_weight": "bold",
                "personality": "approachable"
            },
            "Finance": {
                "color_mood": "conservative",
                "layout_style": "structured",
                "visual_weight": "light",
                "personality": "serious"
            }
        }
        
        return fallback_by_industry.get(industry, fallback_by_industry["Business"])
