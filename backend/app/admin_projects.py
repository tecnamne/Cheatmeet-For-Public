# app/admin_projects.py
"""
Административные эндпоинты для отладки проектов собеседований
Доступны только с ADMIN_API_KEY
"""

from fastapi import APIRouter, Depends, HTTPException, status, Header
from sqlalchemy.orm import Session
from typing import Optional
import logging
import os

from app.db import get_db
from app.models import InterviewProject
from app.question_generation_service import question_generation_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/admin/projects", tags=["admin-projects"])

def verify_admin_api_key(x_admin_api_key: Optional[str] = Header(None)):
    """Проверка административного API ключа"""
    expected_key = os.getenv("ADMIN_API_KEY")
    
    if not expected_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Admin API not configured"
        )
    
    if not x_admin_api_key or x_admin_api_key != expected_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin API key"
        )
    
    return True


@router.get("/{project_id}/generation-status")
async def admin_get_generation_status(
    project_id: int,
    db: Session = Depends(get_db),
    _: bool = Depends(verify_admin_api_key)
):
    """
    [ADMIN] Получение детального статуса генерации для отладки
    """
    try:
        project = db.query(InterviewProject).filter(
            InterviewProject.id == project_id
        ).first()
        
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Project not found"
            )
        
        return {
            "project_id": project.id,
            "user_id": project.user_id,
            "title": project.title,
            "generation_status": project.generation_status,
            "generation_started_at": project.generation_started_at,
            "generation_completed_at": project.generation_completed_at,
            "generation_error": project.generation_error,
            "generation_retry_count": project.generation_retry_count,
            "questions_count": {
                "interviewer": len(project.questions.get("interviewer", [])),
                "candidate": len(project.questions.get("candidate", []))
            },
            "created_at": project.created_at,
            "updated_at": project.updated_at
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Admin error getting generation status for project {project_id}: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error: {str(e)}"
        )


@router.post("/{project_id}/regenerate")
async def admin_regenerate_questions(
    project_id: int,
    force: bool = True,
    db: Session = Depends(get_db),
    _: bool = Depends(verify_admin_api_key)
):
    """
    [ADMIN] Принудительная регенерация вопросов для отладки
    """
    try:
        project = db.query(InterviewProject).filter(
            InterviewProject.id == project_id
        ).first()
        
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Project not found"
            )
        
        old_status = project.generation_status
        success = await question_generation_service.regenerate_questions(project_id, force=force)
        
        if not success:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to start regeneration"
            )
        
        logger.warning(f"ADMIN: Forced regeneration for project {project_id}, old status: {old_status}")
        
        return {
            "success": True,
            "message": f"Regeneration started for project {project_id}",
            "old_status": old_status,
            "new_status": "pending"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Admin error regenerating project {project_id}: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error: {str(e)}"
        )


@router.get("/generation-stats")
async def admin_get_generation_stats(
    db: Session = Depends(get_db),
    _: bool = Depends(verify_admin_api_key)
):
    """
    [ADMIN] Статистика по генерации вопросов
    """
    try:
        from sqlalchemy import func
        
        stats = db.query(
            InterviewProject.generation_status,
            func.count(InterviewProject.id).label('count')
        ).group_by(InterviewProject.generation_status).all()
        
        # Проекты с ошибками генерации
        failed_projects = db.query(InterviewProject).filter(
            InterviewProject.generation_status == 'failed'
        ).order_by(InterviewProject.updated_at.desc()).limit(10).all()
        
        # Проекты в процессе генерации больше 5 минут
        from datetime import datetime, timedelta
        stuck_projects = db.query(InterviewProject).filter(
            InterviewProject.generation_status == 'in_progress',
            InterviewProject.generation_started_at < datetime.utcnow() - timedelta(minutes=5)
        ).all()
        
        return {
            "stats_by_status": {stat.generation_status: stat.count for stat in stats},
            "failed_projects": [
                {
                    "id": p.id,
                    "title": p.title,
                    "error": p.generation_error,
                    "retry_count": p.generation_retry_count,
                    "updated_at": p.updated_at
                } for p in failed_projects
            ],
            "stuck_projects": [
                {
                    "id": p.id,
                    "title": p.title,
                    "started_at": p.generation_started_at,
                    "duration_minutes": (datetime.utcnow() - p.generation_started_at).total_seconds() / 60 if p.generation_started_at else None
                } for p in stuck_projects
            ]
        }
        
    except Exception as e:
        logger.error(f"Admin error getting generation stats: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error: {str(e)}"
        )
