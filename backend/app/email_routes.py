from fastapi import APIRouter, HTTPException, Query
from app.email_service import email_service
from app.events import send_welcome_email, send_password_changed_email
from app.schemas import EmailTestRequest, EmailServiceStatus

router = APIRouter()

@router.post("/test-simple")
async def test_simple_email(to_email: str, template: str = "welcome"):
    """Простой тест отправки email"""
    try:
        if template == "welcome":
            result = email_service.send_welcome_email(to_email, "Тестовый пользователь")
        elif template == "password_changed":
            result = email_service.send_password_changed_email(to_email, "Тестовый пользователь")
        else:
            raise HTTPException(status_code=400, detail="Неизвестный тип шаблона")
        
        return {
            "success": result.success,
            "message": "Email отправлен" if result.success else "Ошибка отправки email",
            "details": {
                "to": result.to_email,
                "subject": result.subject,
                "sent_at": result.sent_at.isoformat(),
                "response": result.response_data
            }
        }
    except Exception as e:
        return {
            "success": False,
            "message": f"Ошибка: {str(e)}",
            "details": None
        }

@router.get("/test-connection")
async def test_smtp_connection():
    """Тестирование SMTP соединения"""
    try:
        result = email_service.test_smtp_connection()
        return result
    except Exception as e:
        return {
            "success": False,
            "error": f"Ошибка тестирования соединения: {str(e)}",
            "details": None
        }

@router.get("/status")
async def get_status():
    """Получение статуса email-сервиса"""
    return {
        "configured": email_service.is_configured(),
        "provider": "Timeweb SMTP",
        "from_email": email_service.from_email,
        "smtp_host": email_service.smtp_host,
        "smtp_port": email_service.smtp_port,
        "smtp_username": email_service.smtp_username
    }
