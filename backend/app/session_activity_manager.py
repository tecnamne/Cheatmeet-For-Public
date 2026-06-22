"""
Менеджер активности сессий для автоматического закрытия неактивных интервью.
Отслеживает активность пользователей и автоматически закрывает сессии при отсутствии активности.
"""

import asyncio
from typing import Dict, Optional
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from app.db import get_db
from app.models import User, Session as SessionModel
from app.logging_config import logger
import json


class SessionActivityManager:
    """Менеджер для мониторинга активности сессий и автоматического закрытия неактивных"""
    
    def __init__(self):
        # Последняя активность: {session_id: datetime}
        self._activity_timestamps: Dict[int, datetime] = {}
        # Состояние сессий: {session_id: "active" | "warning_sent" | "auto_closing"}
        self._session_states: Dict[int, str] = {}
        # Callback'и для отправки WebSocket уведомлений: {session_id: {connection_type: callback}}
        # connection_type может быть "transcription", "chat", "candidate" (но candidate не учитывается)
        self._websocket_callbacks: Dict[int, Dict[str, callable]] = {}
        # Фоновая задача мониторинга
        self._monitoring_task: Optional[asyncio.Task] = None
        # Блокировка для thread-safe операций
        self._lock = asyncio.Lock()
        
        # Настройки таймаутов (можно вынести в конфигурацию)
        self.INACTIVITY_WARNING_MINUTES = 5  # 5 минут до предупреждения
        self.AUTO_CLOSE_MINUTES = 6          # 6 минут до автозакрытия (1 минута после предупреждения)
        self.MONITORING_INTERVAL_SECONDS = 30 # Проверка каждые 30 секунд
    
    async def start_monitoring(self):
        """Запуск фонового мониторинга активности сессий"""
        if self._monitoring_task is None or self._monitoring_task.done():
            self._monitoring_task = asyncio.create_task(self._monitoring_loop())
            logger.info("[ACTIVITY_MONITOR] Session activity monitoring started")
    
    async def stop_monitoring(self):
        """Остановка фонового мониторинга"""
        if self._monitoring_task and not self._monitoring_task.done():
            self._monitoring_task.cancel()
            try:
                await self._monitoring_task
            except asyncio.CancelledError:
                pass
            logger.info("[ACTIVITY_MONITOR] Session activity monitoring stopped")
    
    async def register_session(self, session_id: int, websocket_callback: callable = None, connection_type: str = "unknown"):
        """
        Регистрация сессии для мониторинга активности
        
        Args:
            session_id: ID сессии
            websocket_callback: функция для отправки уведомлений через WebSocket
            connection_type: тип соединения ("transcription", "chat", "candidate")
                           Только "transcription" и "chat" учитываются для автозакрытия
        """
        async with self._lock:
            current_time = datetime.now()
            
            # Если это первая регистрация для сессии
            if session_id not in self._activity_timestamps:
                self._activity_timestamps[session_id] = current_time
                self._session_states[session_id] = "active"
                self._websocket_callbacks[session_id] = {}
                logger.info(f"[ACTIVITY_MONITOR] Session {session_id} registered for activity monitoring")
            
            # Регистрируем callback для конкретного типа соединения
            if websocket_callback:
                self._websocket_callbacks[session_id][connection_type] = websocket_callback
                logger.info(f"[ACTIVITY_MONITOR] Registered WebSocket callback for session {session_id}, type: {connection_type}")
    
    async def unregister_session(self, session_id: int, connection_type: str = "unknown"):
        """
        Отмена мониторинга конкретного соединения сессии
        
        Args:
            session_id: ID сессии
            connection_type: тип соединения ("transcription", "chat", "candidate")
        
        Сессия будет полностью удалена из мониторинга только когда закроются
        ВСЕ соединения (transcription И chat). Candidate не учитывается.
        """
        async with self._lock:
            if session_id in self._websocket_callbacks:
                # Удаляем callback конкретного типа соединения
                self._websocket_callbacks[session_id].pop(connection_type, None)
                logger.info(f"[ACTIVITY_MONITOR] Unregistered {connection_type} callback for session {session_id}")
                
                # Проверяем, остались ли активные соединения (transcription или chat)
                active_connections = [
                    conn_type for conn_type in self._websocket_callbacks[session_id].keys()
                    if conn_type in ["transcription", "chat"]
                ]
                
                # Если не осталось активных соединений, удаляем сессию из мониторинга
                if not active_connections:
                    self._activity_timestamps.pop(session_id, None)
                    self._session_states.pop(session_id, None)
                    self._websocket_callbacks.pop(session_id, None)
                    logger.info(f"[ACTIVITY_MONITOR] Session {session_id} fully unregistered (no active connections)")
                else:
                    logger.info(f"[ACTIVITY_MONITOR] Session {session_id} still has active connections: {active_connections}")
    
    async def update_activity(self, session_id: int):
        """
        Обновление времени последней активности сессии
        Вызывается при получении транскрипций интервьюера или сообщений в Gemini чат
        """
        async with self._lock:
            if session_id in self._activity_timestamps:
                current_time = datetime.now()
                old_time = self._activity_timestamps[session_id]
                self._activity_timestamps[session_id] = current_time
                
                # Сбрасываем состояние к активному, если было предупреждение
                if self._session_states.get(session_id) == "warning_sent":
                    self._session_states[session_id] = "active"
                    logger.info(f"[ACTIVITY_MONITOR] Session {session_id} returned to active state after activity")
                
                # Логируем только если прошло значительное время
                time_diff = (current_time - old_time).total_seconds()
                if time_diff > 30:  # Логируем если прошло больше 30 секунд
                    logger.info(f"[ACTIVITY_MONITOR] Activity updated for session {session_id} (inactive for {time_diff:.1f}s)")
                else:
                    logger.debug(f"[ACTIVITY_MONITOR] Activity updated for session {session_id}")
    
    async def keep_session_alive(self, session_id: int) -> bool:
        """
        Продление жизни сессии (вызов от кнопки "Продолжить")
        Возвращает True если сессия найдена и продлена
        """
        async with self._lock:
            if session_id in self._activity_timestamps:
                current_time = datetime.now()
                self._activity_timestamps[session_id] = current_time
                self._session_states[session_id] = "active"
                
                logger.info(f"[ACTIVITY_MONITOR] Session {session_id} kept alive by user action")
                
                # Отправляем подтверждение через WebSocket
                await self._send_websocket_notification(session_id, {
                    "type": "session_kept_alive",
                    "message": "Сессия продлена. Интервью продолжается.",
                    "timestamp": current_time.isoformat()
                })
                
                return True
            else:
                logger.warning(f"[ACTIVITY_MONITOR] Attempted to keep alive unregistered session {session_id}")
                return False
    
    async def get_session_activity_info(self, session_id: int) -> Optional[dict]:
        """Получение информации об активности сессии"""
        async with self._lock:
            if session_id not in self._activity_timestamps:
                return None
            
            last_activity = self._activity_timestamps[session_id]
            current_time = datetime.now()
            inactive_minutes = (current_time - last_activity).total_seconds() / 60
            
            return {
                "session_id": session_id,
                "last_activity": last_activity.isoformat(),
                "inactive_minutes": round(inactive_minutes, 2),
                "state": self._session_states.get(session_id, "unknown"),
                "monitoring_active": True
            }
    
    async def _monitoring_loop(self):
        """Основной цикл мониторинга активности сессий"""
        logger.info("[ACTIVITY_MONITOR] Activity monitoring loop started")
        
        try:
            while True:
                await asyncio.sleep(self.MONITORING_INTERVAL_SECONDS)
                
                current_time = datetime.now()
                sessions_to_check = []
                
                # Собираем список сессий для проверки
                async with self._lock:
                    sessions_to_check = list(self._activity_timestamps.items())
                
                # Проверяем каждую сессию
                for session_id, last_activity in sessions_to_check:
                    try:
                        await self._check_session_activity(session_id, last_activity, current_time)
                    except Exception as e:
                        logger.error(f"[ACTIVITY_MONITOR] Error checking session {session_id}: {e}")
                        
        except asyncio.CancelledError:
            logger.info("[ACTIVITY_MONITOR] Activity monitoring loop cancelled")
        except Exception as e:
            logger.error(f"[ACTIVITY_MONITOR] Error in monitoring loop: {e}")
        finally:
            logger.info("[ACTIVITY_MONITOR] Activity monitoring loop ended")
    
    async def _check_session_activity(self, session_id: int, last_activity: datetime, current_time: datetime):
        """Проверка активности конкретной сессии"""
        inactive_minutes = (current_time - last_activity).total_seconds() / 60
        current_state = self._session_states.get(session_id, "active")
        
        logger.debug(f"[ACTIVITY_MONITOR] Checking session {session_id}: inactive for {inactive_minutes:.1f} min, state: {current_state}")
        
        # Проверяем, нужно ли отправить предупреждение (5 минут неактивности)
        if inactive_minutes >= self.INACTIVITY_WARNING_MINUTES and current_state == "active":
            await self._send_inactivity_warning(session_id)
            
        # Проверяем, нужно ли автоматически закрыть сессию (6 минут неактивности)
        elif inactive_minutes >= self.AUTO_CLOSE_MINUTES and current_state == "warning_sent":
            await self._auto_close_session(session_id)
    
    async def _send_inactivity_warning(self, session_id: int):
        """Отправка предупреждения о неактивности"""
        async with self._lock:
            self._session_states[session_id] = "warning_sent"
        
        warning_message = {
            "type": "activity_warning",
            "message": "Мы заметили отсутствие активности в вашей сессии. Если интервью продолжается, нажмите пожалуйста \"Продолжить\" в течение 1-й минуты.",
            "countdown_seconds": 60,
            "action_required": "continue_session",
            "timestamp": datetime.now().isoformat()
        }
        
        logger.warning(f"[ACTIVITY_MONITOR] Sending inactivity warning to session {session_id}")
        await self._send_websocket_notification(session_id, warning_message)
    
    async def _auto_close_session(self, session_id: int):
        """Автоматическое закрытие неактивной сессии"""
        async with self._lock:
            self._session_states[session_id] = "auto_closing"
        
        logger.warning(f"[ACTIVITY_MONITOR] Auto-closing inactive session {session_id}")
        
        # Отправляем финальное уведомление о закрытии
        final_message = {
            "type": "session_auto_closed",
            "message": "Сессия закрыта из-за неактивности",
            "reason": "inactivity_timeout",
            "timestamp": datetime.now().isoformat()
        }
        
        await self._send_websocket_notification(session_id, final_message)
        
        # Ждем 3 секунды для доставки уведомления
        await asyncio.sleep(3)
        
        # Вызываем закрытие сессии
        try:
            await self._close_session_internal(session_id, reason="auto_inactivity")
        except Exception as e:
            logger.error(f"[ACTIVITY_MONITOR] Error auto-closing session {session_id}: {e}")
        finally:
            # Убираем сессию из мониторинга (все соединения)
            # Используем специальный флаг для полного удаления при автозакрытии
            async with self._lock:
                self._activity_timestamps.pop(session_id, None)
                self._session_states.pop(session_id, None)
                self._websocket_callbacks.pop(session_id, None)
                logger.info(f"[ACTIVITY_MONITOR] Session {session_id} fully removed from monitoring after auto-close")
    
    async def _send_websocket_notification(self, session_id: int, message: dict):
        """Отправка уведомления через WebSocket"""
        callbacks = self._websocket_callbacks.get(session_id, {})
        
        if not callbacks:
            logger.warning(f"[ACTIVITY_MONITOR] No WebSocket callbacks for session {session_id}")
            return
        
        # Отправляем через все активные соединения (transcription, chat)
        # candidate не получает уведомления об автозакрытии
        for connection_type, callback in callbacks.items():
            try:
                await callback(json.dumps(message))
                logger.info(f"[ACTIVITY_MONITOR] WebSocket notification sent to session {session_id} ({connection_type}): {message['type']}")
            except Exception as e:
                logger.error(f"[ACTIVITY_MONITOR] Error sending WebSocket notification to session {session_id} ({connection_type}): {e}")
    
    async def _close_session_internal(self, session_id: int, reason: str = "auto_inactivity"):
        """Внутренний метод для закрытия сессии с принудительным отключением WebSocket'ов"""
        try:
            # Получаем информацию о сессии для закрытия
            db = next(get_db())
            try:
                session = db.query(SessionModel).filter(SessionModel.id == session_id).first()
                if not session:
                    logger.error(f"[ACTIVITY_MONITOR] Session {session_id} not found for auto-close")
                    return
                
                user_id = session.user_id
                logger.warning(f"[ACTIVITY_MONITOR] Auto-closing session {session_id} for user {user_id}, reason: {reason}")
                
                # СНАЧАЛА принудительно отключаем все WebSocket соединения через minutes_manager
                from app.minutes_manager import minutes_manager
                
                # Проверяем, есть ли активные сессии у пользователя
                if minutes_manager.is_user_active(user_id):
                    logger.warning(f"[ACTIVITY_MONITOR] Force disconnecting all WebSocket connections for user {user_id}")
                    await minutes_manager._force_disconnect_user(user_id)
                    
                    # Ждем немного, чтобы WebSocket'ы успели закрыться
                    await asyncio.sleep(1)
                
                # ЗАТЕМ закрываем сессию в базе данных
                from app.sessions import close_session
                
                # Создаем фиктивного пользователя для авторизации
                class FakeCurrentUser:
                    def __init__(self, user_id):
                        self.id = user_id
                
                fake_user = FakeCurrentUser(user_id)
                result = await close_session(session_id, "auto_closed_inactivity", db, fake_user)
                
                logger.info(f"[ACTIVITY_MONITOR] Session {session_id} auto-closed successfully: {result}")
                
            finally:
                db.close()
                
        except Exception as e:
            logger.error(f"[ACTIVITY_MONITOR] Failed to auto-close session {session_id}: {e}")
            import traceback
            logger.error(f"[ACTIVITY_MONITOR] Traceback: {traceback.format_exc()}")


# Глобальный экземпляр менеджера активности
activity_manager = SessionActivityManager()
