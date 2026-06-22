"""
Задача для очистки истекших удаленных аккаунтов
Запускается периодически (рекомендуется раз в день)
"""

import sys
import os
from datetime import datetime
from sqlalchemy.orm import Session

# Добавляем путь к приложению
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.db import get_db
from app.models import User, Session as SessionModel, UserFile, OAuthAccount, RefreshToken, RememberToken, PasswordResetToken
from app.logging_config import logger
import shutil

def cleanup_expired_accounts():
    """
    Очищает безвозвратно удаленные аккаунты, у которых истек срок восстановления
    """
    db = next(get_db())
    
    try:
        # Находим аккаунты с истекшим сроком восстановления
        expired_accounts = db.query(User).filter(
            User.deleted_at.isnot(None),
            User.recovery_expires_at < datetime.utcnow()
        ).all()
        
        if not expired_accounts:
            logger.info("No expired deleted accounts found")
            return
        
        logger.info(f"Found {len(expired_accounts)} expired deleted accounts")
        
        for user in expired_accounts:
            try:
                logger.info(f"Permanently deleting account: {user.email} (ID: {user.id})")
                
                # Удаляем связанные данные
                # 1. Сессии пользователя
                db.query(SessionModel).filter(SessionModel.user_id == user.id).delete()
                
                # 2. Файлы пользователя
                user_files = db.query(UserFile).filter(UserFile.user_id == user.id).all()
                for file in user_files:
                    # Удаляем физические файлы
                    try:
                        file_path = os.path.join("app/user_data/users", str(user.id))
                        if os.path.exists(file_path):
                            shutil.rmtree(file_path)
                            logger.info(f"Deleted user files directory: {file_path}")
                    except Exception as e:
                        logger.error(f"Error deleting user files for {user.email}: {e}")
                
                db.query(UserFile).filter(UserFile.user_id == user.id).delete()
                
                # 3. OAuth аккаунты
                db.query(OAuthAccount).filter(OAuthAccount.user_id == user.id).delete()
                
                # 4. Токены
                db.query(RefreshToken).filter(RefreshToken.user_id == user.id).delete()
                db.query(RememberToken).filter(RememberToken.user_id == user.id).delete()
                db.query(PasswordResetToken).filter(PasswordResetToken.user_id == user.id).delete()
                
                # 5. Пользователь
                db.delete(user)
                
                db.commit()
                logger.info(f"Successfully deleted account: {user.email}")
                
            except Exception as e:
                logger.error(f"Error deleting account {user.email}: {e}")
                db.rollback()
                
    except Exception as e:
        logger.error(f"Error in cleanup_expired_accounts: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    cleanup_expired_accounts()
