# app/resume.py
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Response
from sqlalchemy.orm import Session
from typing import List, Optional, Union
import json
import time
import logging
from datetime import datetime

from app.db import get_db
from app.auth import get_current_user
from app.models import User, ResumeProfile, WorkExperience, Education, ResumeSkill, ResumeTextEnhancement, ResumeStatus, EnhancementType
from app.schemas import (
    ResumeImportResponse, ResumeFormResponse, ResumeFormData, ResumeGenerationResponse,
    TextEnhancementRequest, TextEnhancementResponse, ResumeRegenerateRequest,
    PersonalInfoSchema, WorkExperienceSchema, EducationSchema, ResumeSkillSchema,
    UniquenessScoreResponse
)
from app.resume_import_service import ResumeImportService
from app.resume_ai_service import ResumeAIService
from app.resume_design_service import ResumeDesignService
from app.resume_uniqueness_analyzer import HumanLikeAnalyzer, TextVariationService
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/backend/resume", tags=["resume"])

# Инициализация сервисов
import_service = ResumeImportService()
ai_service = ResumeAIService()
design_service = ResumeDesignService()
uniqueness_analyzer = HumanLikeAnalyzer()
text_variation_service = TextVariationService()


def _parse_date(date_str: str):
    """Парсинг даты из строки"""
    if not date_str:
        return None
    
    from datetime import datetime, date
    
    # Различные форматы дат
    date_formats = [
        "%Y-%m-%d",
        "%Y-%m",
        "%Y",
        "%d.%m.%Y",
        "%d/%m/%Y"
    ]
    
    for fmt in date_formats:
        try:
            parsed_date = datetime.strptime(str(date_str), fmt).date()
            return parsed_date
        except ValueError:
            continue
    
    return None

# === 1. ИМПОРТ РЕЗЮМЕ (ШАГ 1 - первый скриншот) ===

@router.post("/import", response_model=ResumeImportResponse)
async def import_resume(
    # Универсальные параметры
    url: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    ШАГ 1: Импорт резюме (URL или файл)
    
    Что происходит:
    1. Пользователь загружает файл или вставляет ссылку
    2. Система извлекает текст из файла/URL
    3. AI парсит текст в структурированные данные
    4. Создается черновик резюме в БД (статус 'draft')
    5. Возвращается ID резюме для следующего шага
    """
    
    if not url and not file:
        # Пользователь не предоставил данные - создаем пустое резюме
        resume = ResumeProfile(
            user_guid=current_user.guid,
            title="Новое резюме",
            status=ResumeStatus.DRAFT
        )
        db.add(resume)
        db.commit()
        db.refresh(resume)
        
        return ResumeImportResponse(
            success=True,
            resume_id=resume.id,
            has_data=False,
            message="Создано пустое резюме"
        )
    
    if url and file:
        raise HTTPException(status_code=400, detail="Provide either URL or file, not both")
    
    # Импорт файла или URL
    if url:
        result = await import_service.import_from_url(url, current_user.guid, db)
    else:
        file_data = await file.read()
        result = await import_service.import_from_file(
            file_data, file.filename, current_user.guid, db
        )
    
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result["error"])
    
    # AI-парсинг загруженных данных
    raw_text = result["parsed_data"].get("raw_text", "")
    if raw_text:
        try:
            parsed_data = await ai_service.parse_raw_resume_text(raw_text)
            
            # Создаем резюме с parsed данными
            resume = ResumeProfile(
                user_guid=current_user.guid,
                title=parsed_data.get("personal_info", {}).get("full_name", "Новое резюме"),
                full_name=parsed_data.get("personal_info", {}).get("full_name"),
                email=parsed_data.get("personal_info", {}).get("email"),
                phone=parsed_data.get("personal_info", {}).get("phone"),
                location=parsed_data.get("personal_info", {}).get("location"),
                summary=parsed_data.get("summary"),
                source_file_id=result["file_id"],
                status=ResumeStatus.DRAFT
            )
            db.add(resume)
            db.flush()  # Получаем ID без commit
            
            # Добавляем опыт работы
            for exp_data in parsed_data.get("work_experiences", []):
                work_exp = WorkExperience(
                    resume_id=resume.id,
                    position=exp_data.get("position"),
                    company_name=exp_data.get("company_name"),
                    location=exp_data.get("location"),
                    start_date=_parse_date(exp_data.get("start_date")),
                    end_date=_parse_date(exp_data.get("end_date")),
                    is_current=exp_data.get("is_current", False),
                    description=exp_data.get("description")
                )
                db.add(work_exp)
            
            # Добавляем образование
            for edu_data in parsed_data.get("educations", []):
                education = Education(
                    resume_id=resume.id,
                    institution=edu_data.get("institution"),
                    degree=edu_data.get("degree"),
                    field_of_study=edu_data.get("field_of_study"),
                    start_date=_parse_date(edu_data.get("start_date")),
                    end_date=_parse_date(edu_data.get("end_date")),
                    education_type=edu_data.get("education_type", "higher")
                )
                db.add(education)
            
            # Добавляем навыки
            for skill_data in parsed_data.get("skills", []):
                skill = ResumeSkill(
                    resume_id=resume.id,
                    skill_name=skill_data.get("skill_name"),
                    category=skill_data.get("category", "technical")
                )
                db.add(skill)
            
            db.commit()
            db.refresh(resume)
            
            return ResumeImportResponse(
                success=True,
                resume_id=resume.id,
                has_data=True,
                message="Резюме успешно импортировано и обработано"
            )
            
        except Exception as e:
            logger.error(f"AI parsing failed: {e}")
            # Если AI-парсинг не удался, создаем пустое резюме
            resume = ResumeProfile(
                user_guid=current_user.guid,
                title="Новое резюме",
                source_file_id=result["file_id"],
                status=ResumeStatus.DRAFT
            )
            db.add(resume)
            db.commit()
            db.refresh(resume)
            
            return ResumeImportResponse(
                success=True,
                resume_id=resume.id,
                has_data=False,
                message=f"Файл сохранен, но парсинг не удался: {str(e)}"
            )

# === 2. ПОЛУЧЕНИЕ ДАННЫХ ДЛЯ ФОРМЫ (ШАГ 2 - второй скриншот) ===

@router.get("/{resume_id}/form", response_model=ResumeFormResponse)
async def get_resume_form_data(
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    ШАГ 2: Получение данных для заполнения формы
    """
    
    resume = db.query(ResumeProfile)\
              .filter(
                  ResumeProfile.id == resume_id,
                  ResumeProfile.user_guid == current_user.guid
              )\
              .first()
    
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    return ResumeFormResponse(
        resume_id=resume.id,
        personal_info=PersonalInfoSchema(
            full_name=resume.full_name,
            email=resume.email,
            phone=resume.phone,
            location=resume.location
        ),
        summary=resume.summary,
        work_experiences=[
            WorkExperienceSchema(
                id=exp.id,
                position=exp.position,
                company_name=exp.company_name,
                location=exp.location,
                start_date=exp.start_date,
                end_date=exp.end_date,
                is_current=exp.is_current,
                description=exp.description,
                enhanced_description=exp.enhanced_description
            )
            for exp in resume.work_experiences
        ],
        educations=[
            EducationSchema(
                id=edu.id,
                institution=edu.institution,
                degree=edu.degree,
                field_of_study=edu.field_of_study,
                start_date=edu.start_date,
                end_date=edu.end_date,
                education_type=edu.education_type,
                description=edu.description
            )
            for edu in resume.educations
        ],
        skills=[
            ResumeSkillSchema(
                id=skill.id,
                skill_name=skill.skill_name,
                category=skill.category,
                proficiency_level=skill.proficiency_level
            )
            for skill in resume.skills
        ]
    )

@router.put("/{resume_id}/form", response_model=ResumeFormResponse)
async def update_resume_form_data(
    resume_id: int,
    form_data: ResumeFormData,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    ШАГ 2: Сохранение данных из формы
    """
    
    resume = db.query(ResumeProfile)\
              .filter(
                  ResumeProfile.id == resume_id,
                  ResumeProfile.user_guid == current_user.guid
              )\
              .first()
    
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    # Обновляем основную информацию
    if form_data.personal_info:
        personal = form_data.personal_info
        resume.full_name = personal.full_name
        resume.email = personal.email
        resume.phone = personal.phone
        resume.location = personal.location
    
    if form_data.summary is not None:
        resume.summary = form_data.summary
    
    # Обновляем опыт работы (удаляем старый, добавляем новый)
    if form_data.work_experiences is not None:
        # Удаляем существующий опыт
        db.query(WorkExperience).filter(WorkExperience.resume_id == resume_id).delete()
        
        # Добавляем новый
        for i, exp_data in enumerate(form_data.work_experiences):
            work_exp = WorkExperience(
                resume_id=resume_id,
                position=exp_data.position,
                company_name=exp_data.company_name,
                location=exp_data.location,
                start_date=exp_data.start_date,
                end_date=exp_data.end_date,
                is_current=exp_data.is_current,
                description=exp_data.description,
                enhanced_description=exp_data.enhanced_description,
                order_index=i
            )
            db.add(work_exp)
    
    # Обновляем образование
    if form_data.educations is not None:
        db.query(Education).filter(Education.resume_id == resume_id).delete()
        
        for i, edu_data in enumerate(form_data.educations):
            education = Education(
                resume_id=resume_id,
                institution=edu_data.institution,
                degree=edu_data.degree,
                field_of_study=edu_data.field_of_study,
                start_date=edu_data.start_date,
                end_date=edu_data.end_date,
                education_type=edu_data.education_type,
                description=edu_data.description,
                order_index=i
            )
            db.add(education)
    
    # Обновляем навыки
    if form_data.skills is not None:
        db.query(ResumeSkill).filter(ResumeSkill.resume_id == resume_id).delete()
        
        for i, skill_data in enumerate(form_data.skills):
            skill = ResumeSkill(
                resume_id=resume_id,
                skill_name=skill_data.skill_name,
                category=skill_data.category,
                proficiency_level=skill_data.proficiency_level,
                order_index=i
            )
            db.add(skill)
    
    resume.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(resume)
    
    # Возвращаем обновленные данные
    return await get_resume_form_data(resume_id, current_user, db)

# === 3. ГЕНЕРАЦИЯ ГОТОВОГО РЕЗЮМЕ (ШАГ 3 - третий скриншот) ===

@router.post("/{resume_id}/generate", response_model=ResumeGenerationResponse)
async def generate_resume(
    resume_id: int,
    target_position: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    ШАГ 3: AI-генерация готового резюме
    """
    
    resume = db.query(ResumeProfile)\
              .filter(
                  ResumeProfile.id == resume_id,
                  ResumeProfile.user_guid == current_user.guid
              )\
              .first()
    
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    # Подготавливаем данные для AI
    resume_data = {
        "personal_info": {
            "full_name": resume.full_name,
            "email": resume.email,
            "phone": resume.phone,
            "location": resume.location
        },
        "summary": resume.summary,
        "work_experiences": [
            {
                "position": exp.position,
                "company_name": exp.company_name,
                "description": exp.description
            }
            for exp in resume.work_experiences
        ]
    }
    
    # AI-генерация улучшенного резюме
    try:
        enhanced_data = await ai_service.regenerate_resume(resume_data, target_position)
        logger.info(f"AI enhancement successful for resume {resume_id}")
    except Exception as e:
        logger.warning(f"AI enhancement failed for resume {resume_id}: {e}")
        # Fallback: использовать исходные данные без AI улучшений
        enhanced_data = resume_data
        enhanced_data['ai_enhancement_failed'] = True
    
    # Обновляем резюме улучшенными данными
    if enhanced_data.get("summary"):
        resume.summary = enhanced_data["summary"]
    
    # Обновляем описания опыта работы
    for i, exp in enumerate(resume.work_experiences):
        if (i < len(enhanced_data.get("work_experiences", [])) and 
            enhanced_data["work_experiences"][i].get("enhanced_description")):
            exp.enhanced_description = enhanced_data["work_experiences"][i]["enhanced_description"]
    
    resume.status = ResumeStatus.COMPLETED  # Помечаем как сгенерированное
    resume.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(resume)
    
    return ResumeGenerationResponse(
        resume_id=resume.id,
        generated_data={
            "personal_info": {
                "full_name": resume.full_name,
                "email": resume.email,
                "phone": resume.phone,
                "location": resume.location
            },
            "summary": resume.summary,
            "work_experiences": [
                {
                    "id": exp.id,
                    "position": exp.position,
                    "company_name": exp.company_name,
                    "location": exp.location,
                    "start_date": exp.start_date,
                    "end_date": exp.end_date,
                    "is_current": exp.is_current,
                    "description": exp.description,
                    "enhanced_description": exp.enhanced_description
                }
                for exp in resume.work_experiences
            ],
            "educations": [
                {
                    "institution": edu.institution,
                    "degree": edu.degree,
                    "field_of_study": edu.field_of_study,
                    "start_date": edu.start_date,
                    "end_date": edu.end_date
                }
                for edu in resume.educations
            ],
            "skills": [
                {
                    "skill_name": skill.skill_name,
                    "category": skill.category
                }
                for skill in resume.skills
            ]
        }
    )

# === 4. УЛУЧШЕНИЕ ВЫДЕЛЕННОГО ТЕКСТА ===

@router.post("/{resume_id}/enhance-text", response_model=TextEnhancementResponse)
async def enhance_selected_text(
    resume_id: int,
    request: TextEnhancementRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Улучшение выделенного текста с помощью AI
    
    3 типа улучшений:
    - optimize: компактный и профессиональный текст без воды
    - improve: более релевантный и привлекательный для HR  
    - expand: дополнить профессиональными деталями
    """
    
    # Проверяем доступ к резюме
    resume = db.query(ResumeProfile)\
              .filter(
                  ResumeProfile.id == resume_id,
                  ResumeProfile.user_guid == current_user.guid
              )\
              .first()
    
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    try:
        enhanced_text = await ai_service.enhance_text(
            request.text,
            request.enhancement_type,
            {"target_position": request.target_position}
        )
        
        # Сохраняем историю улучшений
        enhancement = ResumeTextEnhancement(
            resume_id=resume_id,
            section_type="manual",
            original_text=request.text,
            enhanced_text=enhanced_text,
            enhancement_type=EnhancementType(request.enhancement_type)
        )
        db.add(enhancement)
        db.commit()
        
        return TextEnhancementResponse(
            original_text=request.text,
            enhanced_text=enhanced_text,
            enhancement_type=request.enhancement_type
        )
        
    except Exception as e:
        logger.error(f"Text enhancement failed: {e}")
        raise HTTPException(status_code=500, detail=f"AI enhancement failed: {str(e)}")

# === 5. ПОЛНАЯ РЕГЕНЕРАЦИЯ РЕЗЮМЕ ===

@router.post("/{resume_id}/regenerate", response_model=ResumeGenerationResponse)
async def regenerate_complete_resume(
    resume_id: int,
    request: ResumeRegenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Полная регенерация резюме с применением улучшений и оптимизации
    """
    
    resume = db.query(ResumeProfile)\
              .filter(
                  ResumeProfile.id == resume_id,
                  ResumeProfile.user_guid == current_user.guid
              )\
              .first()
    
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    # Подготавливаем данные для полной регенерации
    resume_data = {
        "personal_info": {
            "full_name": resume.full_name,
            "email": resume.email,
            "phone": resume.phone,
            "location": resume.location
        },
        "summary": resume.summary,
        "work_experiences": [
            {
                "position": exp.position,
                "company_name": exp.company_name,
                "description": exp.description
            }
            for exp in resume.work_experiences
        ]
    }
    
    try:
        # Полная регенерация через AI
        enhanced_data = await ai_service.regenerate_resume(resume_data, request.target_position)
        
        # Применяем изменения
        if enhanced_data.get("summary"):
            resume.summary = enhanced_data["summary"]
        
        for i, exp in enumerate(resume.work_experiences):
            if (i < len(enhanced_data.get("work_experiences", [])) and 
                enhanced_data["work_experiences"][i].get("enhanced_description")):
                exp.enhanced_description = enhanced_data["work_experiences"][i]["enhanced_description"]
        
        resume.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(resume)
        
        return ResumeGenerationResponse(
            resume_id=resume.id,
            generated_data={
                "message": "Резюме полностью регенерировано",
                "enhanced_data": enhanced_data
            }
        )
        
    except Exception as e:
        logger.error(f"Regeneration failed: {e}")
        raise HTTPException(status_code=500, detail=f"Regeneration failed: {str(e)}")

# === 6. ЭКСПОРТ В PDF ===

@router.get("/{resume_id}/export/pdf")
async def export_resume_to_pdf(
    resume_id: int,
    target_position: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Экспорт резюме в PDF формат (базовая версия)
    """
    
    resume = db.query(ResumeProfile)\
              .filter(
                  ResumeProfile.id == resume_id,
                  ResumeProfile.user_guid == current_user.guid
              )\
              .first()
    
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    try:
        # Базовая генерация PDF с полной поддержкой кириллицы через транслитерацию
        from reportlab.pdfgen import canvas
        from reportlab.lib.pagesizes import letter
        import io
        
        buffer = io.BytesIO()
        pdf = canvas.Canvas(buffer, pagesize=letter)
        width, height = letter
        
        # Функция для транслитерации кириллицы
        def transliterate(text):
            if not text:
                return ""
            
            cyrillic_to_latin = {
                'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'yo',
                'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm',
                'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u',
                'ф': 'f', 'х': 'h', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'sch', 'ъ': '',
                'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya',
                'А': 'A', 'Б': 'B', 'В': 'V', 'Г': 'G', 'Д': 'D', 'Е': 'E', 'Ё': 'Yo',
                'Ж': 'Zh', 'З': 'Z', 'И': 'I', 'Й': 'Y', 'К': 'K', 'Л': 'L', 'М': 'M',
                'Н': 'N', 'О': 'O', 'П': 'P', 'Р': 'R', 'С': 'S', 'Т': 'T', 'У': 'U',
                'Ф': 'F', 'Х': 'H', 'Ц': 'Ts', 'Ч': 'Ch', 'Ш': 'Sh', 'Щ': 'Sch', 'Ъ': '',
                'Ы': 'Y', 'Ь': '', 'Э': 'E', 'Ю': 'Yu', 'Я': 'Ya'
            }
            result = ''
            for char in text:
                result += cyrillic_to_latin.get(char, char)
            return result
        
        # Преобразуем все данные резюме в ASCII-совместимый формат
        full_name = transliterate(resume.full_name or "Resume")
        email = resume.email or ""
        phone = resume.phone or ""
        location = transliterate(resume.location or "")
        summary = transliterate(resume.summary or "")
        
        # Используем только стандартные шрифты
        font_name = "Helvetica"
        font_bold = "Helvetica-Bold"
        
        logger.info("Using transliterated content for PDF generation")
        
        # Функция для безопасного вывода текста
        def safe_draw_string(pdf_canvas, x, y, text, font, size):
            try:
                if not text:
                    return
                
                pdf_canvas.setFont(font, size)
                # Убираем все символы выше ASCII
                ascii_text = ''.join(char for char in str(text) if ord(char) < 128)
                if not ascii_text.strip():
                    ascii_text = "N/A"
                pdf_canvas.drawString(x, y, ascii_text)
                
            except Exception as e:
                logger.warning(f"Failed to draw text: {e}")
                try:
                    pdf_canvas.setFont("Helvetica", 12)
                    pdf_canvas.drawString(x, y, "Text")
                except:
                    pass
        
        # Заголовок
        safe_draw_string(pdf, 50, height - 50, full_name, font_bold, 16)
        
        y_position = height - 80
        
        # Контактная информация
        if email:
            safe_draw_string(pdf, 50, y_position, f"Email: {email}", font_name, 12)
            y_position -= 20
        if phone:
            safe_draw_string(pdf, 50, y_position, f"Phone: {phone}", font_name, 12)
            y_position -= 20
        if location:
            safe_draw_string(pdf, 50, y_position, f"Location: {location}", font_name, 12)
            y_position -= 30
        
        # О себе
        if summary:
            safe_draw_string(pdf, 50, y_position, "Summary:", font_bold, 14)
            y_position -= 20
            
            # Разбиваем текст по строкам
            lines = summary.split('\n')
            for line in lines:
                if len(line) > 80:
                    words = line.split(' ')
                    current_line = ""
                    for word in words:
                        if len(current_line + word) > 80:
                            safe_draw_string(pdf, 50, y_position, current_line.strip(), font_name, 11)
                            y_position -= 15
                            current_line = word + " "
                        else:
                            current_line += word + " "
                    if current_line.strip():
                        safe_draw_string(pdf, 50, y_position, current_line.strip(), font_name, 11)
                        y_position -= 15
                else:
                    safe_draw_string(pdf, 50, y_position, line, font_name, 11)
                    y_position -= 15
            y_position -= 10
        
        # Опыт работы
        if resume.work_experiences:
            safe_draw_string(pdf, 50, y_position, "Work Experience:", font_bold, 14)
            y_position -= 25
            
            for exp in resume.work_experiences:
                if y_position < 100:  # Переходим на новую страницу
                    pdf.showPage()
                    y_position = height - 50
                
                # Должность и компания
                position = transliterate(exp.position or "Position")
                company = transliterate(exp.company_name or "Company")
                position_company = f"{position} at {company}"
                safe_draw_string(pdf, 50, y_position, position_company, font_bold, 12)
                y_position -= 15
                
                # Даты
                if exp.start_date or exp.end_date:
                    date_range = f"{exp.start_date or ''} - {exp.end_date or 'Present' if exp.is_current else exp.end_date or ''}"
                    safe_draw_string(pdf, 50, y_position, date_range, font_name, 10)
                    y_position -= 15
                
                # Описание
                description = transliterate(exp.enhanced_description or exp.description or "")
                if description:
                    desc_lines = description.split('\n')
                    for line in desc_lines:
                        if len(line) > 85:
                            words = line.split(' ')
                            current_line = ""
                            for word in words:
                                if len(current_line + word) > 85:
                                    safe_draw_string(pdf, 70, y_position, current_line.strip(), font_name, 10)
                                    y_position -= 12
                                    current_line = word + " "
                                else:
                                    current_line += word + " "
                            if current_line.strip():
                                safe_draw_string(pdf, 70, y_position, current_line.strip(), font_name, 10)
                                y_position -= 12
                        else:
                            safe_draw_string(pdf, 70, y_position, line, font_name, 10)
                            y_position -= 12
                    y_position -= 5
                
                y_position -= 10
        
        # Навыки
        if resume.skills:
            if y_position < 150:
                pdf.showPage()
                y_position = height - 50
            
            safe_draw_string(pdf, 50, y_position, "Skills:", font_bold, 14)
            y_position -= 20
            
            skills_list = [transliterate(skill.skill_name) for skill in resume.skills if skill.skill_name]
            skills_text = ", ".join(skills_list)
            
            # Разбиваем навыки по строкам
            if skills_text:
                words = skills_text.split(', ')
                current_line = ""
                for skill in words:
                    if len(current_line + skill) > 80:
                        safe_draw_string(pdf, 50, y_position, current_line.rstrip(', '), font_name, 11)
                        y_position -= 15
                        current_line = skill + ", "
                    else:
                        current_line += skill + ", "
                if current_line:
                    safe_draw_string(pdf, 50, y_position, current_line.rstrip(', '), font_name, 11)
        
        pdf.save()
        buffer.seek(0)
        
        # Создаем уникальное имя файла
        timestamp = int(time.time())
        safe_name = transliterate(resume.full_name or 'candidate').replace(' ', '_')
        # Убираем все небезопасные символы
        safe_name = ''.join(char for char in safe_name if char.isalnum() or char == '_')
        filename = f"resume_{safe_name}_{timestamp}.pdf"
        
        logger.info(f"PDF generated successfully with filename: {filename}")
        
        return Response(
            content=buffer.getvalue(),
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
        
    except Exception as e:
        logger.error(f"PDF generation failed: {e}")
        raise HTTPException(status_code=500, detail="PDF generation failed")

# === 7. АНАЛИЗ УНИКАЛЬНОСТИ РЕЗЮМЕ ===

@router.get("/{resume_id}/uniqueness-score", response_model=UniquenessScoreResponse)
async def get_resume_uniqueness_score(
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Анализ уникальности резюме для предотвращения детекции AI
    """
    
    resume = db.query(ResumeProfile)\
              .filter(
                  ResumeProfile.id == resume_id,
                  ResumeProfile.user_guid == current_user.guid
              )\
              .first()
    
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    # Подготавливаем данные для анализа
    resume_data = {
        "summary": resume.summary,
        "work_experiences": [
            {
                "position": exp.position,
                "description": exp.enhanced_description or exp.description
            }
            for exp in resume.work_experiences if exp.description or exp.enhanced_description
        ],
        "career_progression": resume.work_experiences,
        "formatting_style": "professional"
    }
    
    try:
        # Анализируем резюме на человечность
        authenticity_scores = uniqueness_analyzer.analyze_resume_authenticity(resume_data)
        
        # Рассчитываем общий скор уникальности
        overall_score = sum(authenticity_scores.values()) / len(authenticity_scores)
        
        # Формируем рекомендации
        recommendations = []
        if authenticity_scores["text_variety"] < 0.7:
            recommendations.append("Добавить больше вариативности в формулировки")
        if authenticity_scores["natural_inconsistencies"] < 0.6:
            recommendations.append("Добавить легкие естественные несовершенства в форматирование")
        if authenticity_scores["personal_voice"] < 0.5:
            recommendations.append("Добавить больше личностных выражений в секцию 'О себе'")
        
        # Определяем риск детекции
        if overall_score > 0.8:
            detection_risk = "low"
        elif overall_score > 0.6:
            detection_risk = "medium"  
        else:
            detection_risk = "high"
        
        return UniquenessScoreResponse(
            overall_uniqueness_score=overall_score,
            detailed_scores=authenticity_scores,
            recommendations=recommendations,
            detection_risk=detection_risk
        )
        
    except Exception as e:
        logger.error(f"Uniqueness analysis failed: {e}")
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")


# === ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ===

def _parse_date(date_str: str):
    """Парсинг даты из строки"""
    if not date_str:
        return None
    
    from datetime import datetime, date
    
    # Различные форматы дат
    date_formats = [
        "%Y-%m-%d",
        "%Y-%m",
        "%Y",
        "%d.%m.%Y",
        "%d/%m/%Y"
    ]
    
    for fmt in date_formats:
        try:
            parsed_date = datetime.strptime(str(date_str), fmt).date()
            return parsed_date
        except ValueError:
            continue
    
    return None


# === ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ===

def _parse_date(date_str: str):
    """Парсинг даты из строки"""
    if not date_str:
        return None
    
    from datetime import datetime, date
    
    # Различные форматы дат
    date_formats = [
        "%Y-%m-%d",
        "%Y-%m",
        "%Y",
        "%d.%m.%Y",
        "%d/%m/%Y"
    ]
    
    for fmt in date_formats:
        try:
            parsed_date = datetime.strptime(str(date_str), fmt).date()
            return parsed_date
        except ValueError:
            continue
    
    return None
