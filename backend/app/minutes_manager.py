"""
Менеджер минут для WebSocket соединений.
Отвечает за списание минут в реальном времени во время активных сессий.
"""

import asyncio
from typing import Dict, Set, Optional
from datetime import datetime
from sqlalchemy.orm import Session
from app.db import get_db
from app.models import User, SessionMessage
from app.logging_config import logger


class MinutesManager:
    """Менеджер для работы с минутами пользователей в реальном времени"""
    
    def __init__(self):
        # Активные сессии: user_id -> dict{"chat": set(session_ids), "transcription": set(session_ids), "candidate": set(session_ids)}
        self._active_sessions: Dict[int, Dict[str, Set[int]]] = {}
        # Таски списания минут: user_id -> asyncio.Task
        self._deduction_tasks: Dict[int, asyncio.Task] = {}
        # Время начала сессий: (user_id, session_id, connection_type) -> datetime
        self._session_start_times: Dict[tuple, datetime] = {}
        # Колбэки для принудительного отключения: session_id -> список callback_function
        self._disconnect_callbacks: Dict[int, list] = {}
        # Блокировка для thread-safe операций
        self._lock = asyncio.Lock()
        # Флаги для отправки уведомлений о низком балансе (чтобы не спамить): user_id -> set(minutes_levels)
        self._low_balance_warnings_sent: Dict[int, Set[int]] = {}
    
    async def check_user_minutes(self, user_id: int) -> int:
        """Проверяет количество минут у пользователя"""
        try:
            db: Session = next(get_db())
            user = db.query(User).filter(User.id == user_id).first()
            if user:
                return user.minutes or 0
            return 0
        except Exception as e:
            logger.error(f"Error checking user minutes for user {user_id}: {e}")
            return 0
        finally:
            db.close()
    
    async def can_start_session(self, user_id: int) -> bool:
        """Проверяет, может ли пользователь начать сессию (есть ли минуты)"""
        minutes = await self.check_user_minutes(user_id)
        return minutes > 0
    
    async def start_session(self, user_id: int, session_id: int, connection_type: str = "chat", disconnect_callback: callable = None) -> bool:
        """
        Начинает отслеживание сессии для пользователя.
        connection_type: "chat", "transcription", "candidate" 
        Возвращает True если сессия началась, False если недостаточно минут.
        """
        async with self._lock:
            # Проверяем минуты только для основных соединений (chat и transcription)
            if connection_type in ["chat", "transcription"] and not await self.can_start_session(user_id):
                logger.warning(f"User {user_id} tried to start {connection_type} session {session_id} with insufficient minutes")
                return False
            
            # Добавляем сессию к активным
            if user_id not in self._active_sessions:
                self._active_sessions[user_id] = {"chat": set(), "transcription": set(), "candidate": set()}
            
            # Проверяем, есть ли уже активные основные соединения (chat или transcription)
            current_main_sessions = len(self._active_sessions[user_id]["chat"]) + len(self._active_sessions[user_id]["transcription"])
            
            # Если это первое основное соединение пользователя, запускаем задачу списания
            if current_main_sessions == 0 and connection_type in ["chat", "transcription"]:
                self._deduction_tasks[user_id] = asyncio.create_task(
                    self._deduction_loop(user_id)
                )
                logger.info(f"Started minutes deduction task for user {user_id} (first {connection_type} connection)")
            
            self._active_sessions[user_id][connection_type].add(session_id)
            self._session_start_times[(user_id, session_id, connection_type)] = datetime.now()
            
            # Регистрируем колбэк для принудительного отключения
            if disconnect_callback:
                if session_id not in self._disconnect_callbacks:
                    self._disconnect_callbacks[session_id] = []
                self._disconnect_callbacks[session_id].append(disconnect_callback)
                logger.info(f"Registered disconnect callback for {connection_type} session {session_id}. Total callbacks: {len(self._disconnect_callbacks[session_id])}")
            
            total_sessions = sum(len(sessions) for sessions in self._active_sessions[user_id].values())
            main_sessions = len(self._active_sessions[user_id]["chat"]) + len(self._active_sessions[user_id]["transcription"])
            logger.info(f"{connection_type.capitalize()} session {session_id} started for user {user_id}. Total sessions: {total_sessions}, Main sessions: {main_sessions}")
            return True
    
    async def end_session(self, user_id: int, session_id: int, connection_type: str = "chat"):
        """Завершает отслеживание сессии для пользователя"""
        async with self._lock:
            if user_id in self._active_sessions and session_id in self._active_sessions[user_id][connection_type]:
                self._active_sessions[user_id][connection_type].discard(session_id)
                
                # Удаляем все колбэки для сессии
                if session_id in self._disconnect_callbacks:
                    del self._disconnect_callbacks[session_id]
                
                # Удаляем время начала сессии
                session_key = (user_id, session_id, connection_type)
                if session_key in self._session_start_times:
                    start_time = self._session_start_times.pop(session_key)
                    duration = (datetime.now() - start_time).total_seconds() / 60  # в минутах
                    logger.info(f"{connection_type.capitalize()} session {session_id} for user {user_id} ended. Duration: {duration:.2f} minutes")
                
                # Проверяем, есть ли еще основные активные соединения (chat или transcription)
                main_sessions_count = len(self._active_sessions[user_id]["chat"]) + len(self._active_sessions[user_id]["transcription"])
                total_sessions = sum(len(sessions) for sessions in self._active_sessions[user_id].values())
                
                # Если у пользователя больше нет основных активных сессий, проверяем минуты
                if main_sessions_count == 0:
                    if user_id in self._deduction_tasks:
                        # Проверяем текущие минуты пользователя
                        current_minutes = await self.check_user_minutes(user_id)
                        
                        # Если у пользователя еще есть минуты, даем циклу завершиться естественно
                        # Если минут нет, можем сразу отменить
                        if current_minutes <= 0:
                            self._deduction_tasks[user_id].cancel()
                            del self._deduction_tasks[user_id]
                            logger.info(f"Stopped minutes deduction task for user {user_id} (no main sessions left and no minutes)")
                        else:
                            logger.info(f"User {user_id} has no active sessions but {current_minutes} minutes remain - letting deduction cycle complete naturally")
                    
                    # Если вообще нет активных сессий, очищаем пользователя
                    if total_sessions == 0:
                        del self._active_sessions[user_id]
                        # Очищаем флаги предупреждений о низком балансе
                        if user_id in self._low_balance_warnings_sent:
                            del self._low_balance_warnings_sent[user_id]
                            logger.info(f"Cleared low balance warning flags for user {user_id}")
                
                logger.info(f"{connection_type.capitalize()} session {session_id} ended for user {user_id}. Remaining - Total: {total_sessions}, Main: {main_sessions_count}")
    
    async def _deduction_loop(self, user_id: int):
        """Основной цикл списания минут каждые 60 секунд"""
        logger.info(f"[DEDUCTION_LOOP] Minutes deduction loop started for user {user_id}")
        
        try:
            while True:
                await asyncio.sleep(60)  # Ждем 60 секунд
                
                # Проверяем, есть ли еще основные активные сессии (chat или transcription)
                async with self._lock:
                    if user_id not in self._active_sessions:
                        logger.info(f"[DEDUCTION_LOOP] No sessions for user {user_id}, stopping deduction loop")
                        break
                    
                    main_sessions_count = len(self._active_sessions[user_id]["chat"]) + len(self._active_sessions[user_id]["transcription"])
                    
                    # Если нет основных сессий, проверяем минуты
                    if main_sessions_count == 0:
                        current_minutes = await self.check_user_minutes(user_id)
                        if current_minutes <= 0:
                            logger.info(f"[DEDUCTION_LOOP] No main sessions for user {user_id} and no minutes, stopping deduction loop")
                            break
                        else:
                            logger.info(f"[DEDUCTION_LOOP] No main sessions for user {user_id} but {current_minutes} minutes remain - performing final deduction cycle")
                    
                    chat_sessions = list(self._active_sessions[user_id]["chat"])
                    transcription_sessions = list(self._active_sessions[user_id]["transcription"])
                    candidate_sessions = list(self._active_sessions[user_id]["candidate"])
                
                logger.info(f"[DEDUCTION_LOOP] User {user_id} has {main_sessions_count} main sessions - Chat: {chat_sessions}, Transcription: {transcription_sessions}, Candidate: {candidate_sessions}")
                
                # Списываем минуту
                success = await self._deduct_minute(user_id)
                if not success:
                    logger.warning(f"[DEDUCTION_LOOP] Failed to deduct minute for user {user_id}, triggering force disconnect")
                    await self._force_disconnect_user(user_id)
                    break
                    
        except asyncio.CancelledError:
            logger.info(f"[DEDUCTION_LOOP] Minutes deduction loop cancelled for user {user_id}")
        except Exception as e:
            logger.error(f"[DEDUCTION_LOOP] Error in minutes deduction loop for user {user_id}: {e}")
            await self._force_disconnect_user(user_id)
        finally:
            # Очищаем задачу из трекинга при завершении
            async with self._lock:
                if user_id in self._deduction_tasks:
                    del self._deduction_tasks[user_id]
                    logger.info(f"[DEDUCTION_LOOP] Cleaned up deduction task for user {user_id}")
    
    async def _deduct_minute(self, user_id: int) -> bool:
        """
        Списывает одну минуту у пользователя.
        Возвращает True если списание прошло успешно, False если минут нет.
        """
        try:
            db: Session = next(get_db())
            user = db.query(User).filter(User.id == user_id).first()
            
            if not user:
                logger.error(f"[DEDUCT_MINUTE] User {user_id} not found for minute deduction")
                return False
            
            current_minutes = user.minutes or 0
            logger.info(f"[DEDUCT_MINUTE] User {user_id} current minutes before deduction: {current_minutes}")
            
            if current_minutes <= 0:
                logger.warning(f"[DEDUCT_MINUTE] User {user_id} has no minutes left ({current_minutes}) - triggering force disconnect")
                return False
            
            # Списываем минуту
            user.minutes = current_minutes - 1
            
            # Обновляем поле low_minutes: если достигли ≤5 минут, устанавливаем false
            if user.minutes <= 5:
                user.low_minutes = False
            
            db.commit()
            
            logger.info(f"[DEDUCT_MINUTE] Successfully deducted 1 minute from user {user_id}. Remaining: {user.minutes}, low_minutes: {user.low_minutes}")
            
            # Если достигли 0 минут, логируем это как критическое событие
            if user.minutes == 0:
                logger.critical(f"[DEDUCT_MINUTE] ⚠️  User {user_id} has reached 0 minutes - next cycle will trigger disconnect!")
            elif user.minutes <= 2:
                logger.warning(f"[DEDUCT_MINUTE] User {user_id} has only {user.minutes} minutes left!")
            
            # Проверяем нужно ли отправить уведомление о низком балансе (≤5 минут)
            if user.minutes <= 5:
                await self._send_low_minutes_warning(user_id, user.minutes)
            
            # Логируем в таблицу сессий (если нужно)
            await self._log_minute_deduction(user_id, db)
            
            return True
            
        except Exception as e:
            logger.error(f"[DEDUCT_MINUTE] Error deducting minute for user {user_id}: {e}")
            db.rollback()
            return False
        finally:
            db.close()
    
    async def _log_minute_deduction(self, user_id: int, db: Session):
        """Логирует списание минуты в таблицу сообщений сессии"""
        try:
            # Получаем активные основные сессии пользователя (chat и transcription)
            async with self._lock:
                active_sessions = set()
                if user_id in self._active_sessions:
                    active_sessions.update(self._active_sessions[user_id]["chat"])
                    active_sessions.update(self._active_sessions[user_id]["transcription"])
            
            # Для каждой активной основной сессии добавляем системное сообщение
            for session_id in active_sessions:
                message = SessionMessage(
                    session_id=session_id,
                    message_type="system",
                    content="1 minute deducted",
                    created_at=datetime.now()
                )
                db.add(message)
            
            db.commit()
            
        except Exception as e:
            logger.error(f"Error logging minute deduction for user {user_id}: {e}")
    
    async def _force_disconnect_user(self, user_id: int):
        """Принудительно отключает все сессии пользователя"""
        logger.warning(f"[FORCE_DISCONNECT] Starting force disconnect process for user {user_id}")
        
        async with self._lock:
            if user_id in self._active_sessions:
                # Собираем все активные сессии
                all_active_sessions = set()
                chat_sessions = self._active_sessions[user_id]["chat"]
                transcription_sessions = self._active_sessions[user_id]["transcription"] 
                candidate_sessions = self._active_sessions[user_id]["candidate"]
                
                all_active_sessions.update(chat_sessions)
                all_active_sessions.update(transcription_sessions)
                all_active_sessions.update(candidate_sessions)
                
                main_sessions_count = len(chat_sessions) + len(transcription_sessions)
                
                logger.warning(f"[FORCE_DISCONNECT] User {user_id} has {len(all_active_sessions)} total sessions ({main_sessions_count} main)")
                logger.warning(f"[FORCE_DISCONNECT] Chat: {list(chat_sessions)}, Transcription: {list(transcription_sessions)}, Candidate: {list(candidate_sessions)}")
                
                # Проверяем какие callback'и есть
                available_callbacks = []
                total_callbacks = 0
                for session_id in all_active_sessions:
                    if session_id in self._disconnect_callbacks:
                        callback_count = len(self._disconnect_callbacks[session_id])
                        available_callbacks.append(f"{session_id}({callback_count})")
                        total_callbacks += callback_count
                
                logger.warning(f"[FORCE_DISCONNECT] Available callbacks for sessions: {available_callbacks}")
                logger.warning(f"[FORCE_DISCONNECT] Total callbacks to call: {total_callbacks}")
                
                # Вызываем колбэки для принудительного отключения ВСЕХ сессий (включая candidate)
                disconnected_sessions = []
                total_called = 0
                for session_id in all_active_sessions:
                    if session_id in self._disconnect_callbacks:
                        callbacks = self._disconnect_callbacks[session_id]
                        logger.warning(f"[FORCE_DISCONNECT] Session {session_id} has {len(callbacks)} callbacks")
                        
                        for i, callback in enumerate(callbacks):
                            try:
                                logger.warning(f"[FORCE_DISCONNECT] Calling callback {i+1}/{len(callbacks)} for session {session_id}")
                                await callback(session_id, "insufficient_minutes")
                                total_called += 1
                                logger.warning(f"[FORCE_DISCONNECT] Successfully called callback {i+1} for session {session_id}")
                            except Exception as e:
                                logger.error(f"[FORCE_DISCONNECT] Error calling callback {i+1} for session {session_id}: {e}")
                                import traceback
                                logger.error(f"[FORCE_DISCONNECT] Traceback: {traceback.format_exc()}")
                        
                        disconnected_sessions.append(session_id)
                    else:
                        logger.error(f"[FORCE_DISCONNECT] No disconnect callbacks found for session {session_id}")
                
                logger.warning(f"[FORCE_DISCONNECT] Called {total_called} callbacks for {len(disconnected_sessions)} sessions: {disconnected_sessions}")
                
                # Очищаем все активные сессии пользователя
                for session_id in all_active_sessions:
                    # Очищаем время начала для всех типов соединений
                    for connection_type in ["chat", "transcription", "candidate"]:
                        session_key = (user_id, session_id, connection_type)
                        if session_key in self._session_start_times:
                            del self._session_start_times[session_key]
                    
                    if session_id in self._disconnect_callbacks:
                        callback_count = len(self._disconnect_callbacks[session_id])
                        del self._disconnect_callbacks[session_id]
                        logger.warning(f"[FORCE_DISCONNECT] Cleared {callback_count} callbacks for session {session_id}")
                
                del self._active_sessions[user_id]
                
                # Очищаем флаги предупреждений о низком балансе
                if user_id in self._low_balance_warnings_sent:
                    del self._low_balance_warnings_sent[user_id]
                    logger.warning(f"[FORCE_DISCONNECT] Cleared low balance warning flags for user {user_id}")
                
                # Останавливаем задачу списания
                if user_id in self._deduction_tasks:
                    self._deduction_tasks[user_id].cancel()
                    del self._deduction_tasks[user_id]
                    logger.warning(f"[FORCE_DISCONNECT] Cancelled deduction task for user {user_id}")
            else:
                logger.warning(f"[FORCE_DISCONNECT] User {user_id} has no active sessions to disconnect")
        
        logger.warning(f"[FORCE_DISCONNECT] Force disconnect process completed for user {user_id}")
    
    async def get_user_active_sessions(self, user_id: int) -> Set[int]:
        """Получает список активных сессий пользователя"""
        async with self._lock:
            if user_id not in self._active_sessions:
                return set()
            
            all_sessions = set()
            all_sessions.update(self._active_sessions[user_id]["chat"])
            all_sessions.update(self._active_sessions[user_id]["transcription"])
            all_sessions.update(self._active_sessions[user_id]["candidate"])
            return all_sessions
    
    async def get_session_duration(self, user_id: int, session_id: int, connection_type: str = "chat") -> Optional[float]:
        """Получает длительность сессии в минутах"""
        session_key = (user_id, session_id, connection_type)
        if session_key in self._session_start_times:
            start_time = self._session_start_times[session_key]
            duration = (datetime.now() - start_time).total_seconds() / 60
            return duration
        return None
    
    def is_user_active(self, user_id: int) -> bool:
        """Проверяет, есть ли у пользователя активные основные сессии (chat или transcription)"""
        if user_id not in self._active_sessions:
            return False
        main_count = len(self._active_sessions[user_id]["chat"]) + len(self._active_sessions[user_id]["transcription"])
        return main_count > 0

    async def get_low_minutes_warning(self, user_id: int) -> Optional[dict]:
        """Возвращает предупреждение о низких минутах если нужно"""
        try:
            current_minutes = await self.check_user_minutes(user_id)
            
            # Возвращаем предупреждение если осталось 5 или меньше минут
            if current_minutes <= 5:
                return {
                    "type": "low_minutes_warning",
                    "message": f"Уважаемый пользователь, напоминаем вам о том, что на вашем счету осталось {current_minutes} минут",
                    "remaining_minutes": current_minutes,
                    "timestamp": datetime.now().isoformat()
                }
            
            return None
            
        except Exception as e:
            logger.error(f"Error getting low minutes warning for user {user_id}: {e}")
            return None
    
    async def _should_send_low_minutes_warning(self, user_id: int) -> bool:
        """Проверяет, нужно ли отправлять предупреждение о низком балансе минут"""
        try:
            current_minutes = await self.check_user_minutes(user_id)
            
            # Отправляем предупреждение если осталось 5 или меньше минут
            if current_minutes <= 5:
                # Проверяем, отправляли ли уже уведомление для этого уровня минут
                if user_id not in self._low_balance_warnings_sent:
                    return True
                
                if current_minutes not in self._low_balance_warnings_sent[user_id]:
                    return True
            
            return False
            
        except Exception as e:
            logger.error(f"Error checking if should send low minutes warning for user {user_id}: {e}")
            return False

    async def _send_low_minutes_warning(self, user_id: int, remaining_minutes: int):
        """Отправляет предупреждение о низком балансе минут через WebSocket"""
        try:
            # Проверяем, отправляли ли уже уведомление для этого уровня минут
            if user_id not in self._low_balance_warnings_sent:
                self._low_balance_warnings_sent[user_id] = set()
            
            # Отправляем уведомление только если для этого количества минут еще не отправляли
            if remaining_minutes not in self._low_balance_warnings_sent[user_id]:
                # Получаем активные сессии пользователя
                async with self._lock:
                    if user_id not in self._active_sessions:
                        return
                    
                    chat_sessions = list(self._active_sessions[user_id]["chat"])
                    transcription_sessions = list(self._active_sessions[user_id]["transcription"])
                
                logger.info(f"[LOW_MINUTES_WARNING] Sending warning to user {user_id}: {remaining_minutes} minutes remaining")
                
                # Отправляем уведомление во все активные chat сессии
                for session_id in chat_sessions:
                    try:
                        # Импортируем здесь чтобы избежать circular imports
                        from app.websocket_chat import manager as chat_manager
                        await chat_manager.send_low_minutes_warning(session_id, remaining_minutes)
                        logger.info(f"[LOW_MINUTES_WARNING] Sent to chat session {session_id}")
                    except Exception as e:
                        logger.error(f"[LOW_MINUTES_WARNING] Error sending to chat session {session_id}: {e}")
                
                # Отправляем уведомление во все активные transcription сессии
                for session_id in transcription_sessions:
                    try:
                        # Импортируем здесь чтобы избежать circular imports
                        from app.websocket_transcription import manager as transcription_manager
                        await transcription_manager.send_low_minutes_warning(session_id, remaining_minutes)
                        logger.info(f"[LOW_MINUTES_WARNING] Sent to transcription session {session_id}")
                    except Exception as e:
                        logger.error(f"[LOW_MINUTES_WARNING] Error sending to transcription session {session_id}: {e}")
                
                # Помечаем что для этого уровня минут уже отправили уведомление
                self._low_balance_warnings_sent[user_id].add(remaining_minutes)
                logger.info(f"[LOW_MINUTES_WARNING] Marked {remaining_minutes} minutes as warned for user {user_id}")
                
            else:
                logger.debug(f"[LOW_MINUTES_WARNING] Already sent warning for {remaining_minutes} minutes to user {user_id}")
                
        except Exception as e:
            logger.error(f"[LOW_MINUTES_WARNING] Error sending low minutes warning to user {user_id}: {e}")


# Глобальный экземпляр менеджера минут
minutes_manager = MinutesManager()
