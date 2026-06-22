import os
import json
import logging
from typing import Dict, Optional
from datetime import datetime
from pathlib import Path
import asyncio
from fastapi import WebSocket, WebSocketDisconnect, HTTPException, Depends, Query
from sqlalchemy.orm import Session as DatabaseSession
from app.db import get_db
from app.models import Session, User, SessionMessage
from app.auth import get_user_from_token
from app.ws_security.token_service import verify_ws_token
from app.deepgram_service import deepgram_manager
from app.minutes_manager import minutes_manager
from app.session_activity_manager import activity_manager
from app.schemas import InsufficientMinutesNotification, SessionForcedEndNotification, LowMinutesWarningNotification
from app.ws_security import ws_rate_limiter, connection_manager, heartbeat_manager, payload_validator, WSCloseCode

# Настройка логирования
logger = logging.getLogger(__name__)

class TranscriptionWebSocketManager:
    def __init__(self):
        # Активные соединения: {session_id: websocket}
        self.active_connections: Dict[int, WebSocket] = {}
        self.sequence_counters: Dict[int, int] = {}
        self.force_disconnected: Dict[int, bool] = {}  # Флаг принудительного отключения
        
    async def connect(self, websocket: WebSocket, session_id: int, user_id: int):
        """Подключение к WebSocket транскрипции"""
        await websocket.accept()
        self.active_connections[session_id] = websocket
        self.sequence_counters[session_id] = 0
        self.force_disconnected[session_id] = False  # Сбрасываем флаг
        logger.info(f"Transcription WebSocket connected: session_id={session_id}, user_id={user_id}")
        
    def disconnect(self, session_id: int):
        """Отключение от WebSocket транскрипции"""
        if session_id in self.active_connections:
            del self.active_connections[session_id]
        if session_id in self.sequence_counters:
            del self.sequence_counters[session_id]
        if session_id in self.force_disconnected:
            del self.force_disconnected[session_id]
        logger.info(f"Transcription WebSocket disconnected: session_id={session_id}")
        
    async def send_error(self, websocket: WebSocket, error_message: str):
        """Отправка ошибки клиенту"""
        try:
            await websocket.send_text(json.dumps({
                "type": "error",
                "error": error_message,
                "timestamp": datetime.now().isoformat()
            }))
        except Exception as e:
            logger.error(f"Failed to send error message: {e}")
    
    async def send_minutes_notification(self, session_id: int, notification: dict):
        """Отправка уведомлений о минутах"""
        if session_id in self.active_connections:
            try:
                await self.active_connections[session_id].send_text(json.dumps(notification))
            except Exception as e:
                logger.error(f"Error sending minutes notification to session {session_id}: {e}")
    
    async def send_low_minutes_warning(self, session_id: int, remaining_minutes: int):
        """Отправка предупреждения о низком балансе минут"""
        if session_id in self.active_connections:
            try:
                notification = LowMinutesWarningNotification(
                    message=f"Уважаемый пользователь, напоминаем вам о том, что на вашем счету осталось {remaining_minutes} минут",
                    remaining_minutes=remaining_minutes
                )
                await self.send_minutes_notification(session_id, notification.dict())
                logger.info(f"Sent low minutes warning to session {session_id}: {remaining_minutes} minutes remaining")
            except Exception as e:
                logger.error(f"Error sending low minutes warning to session {session_id}: {e}")
    
    async def force_disconnect(self, session_id: int, reason: str = "insufficient_minutes"):
        """Принудительное отключение WebSocket соединения"""
        logger.warning(f"[TRANSCRIPTION_FORCE_DISCONNECT] Called for session {session_id}, reason: {reason}")
        
        if session_id in self.active_connections:
            logger.warning(f"[TRANSCRIPTION_FORCE_DISCONNECT] Found active connection for session {session_id}")
            websocket = self.active_connections[session_id]
            
            try:
                # Проверяем состояние WebSocket
                logger.warning(f"[TRANSCRIPTION_FORCE_DISCONNECT] WebSocket state before close: {websocket.client_state}")
                
                # Отправляем уведомление о принудительном отключении
                notification = SessionForcedEndNotification(reason=reason)
                await self.send_minutes_notification(session_id, notification.dict())
                logger.warning(f"[TRANSCRIPTION_FORCE_DISCONNECT] Sent notification to session {session_id}")
                
                # Принудительно завершаем Deepgram соединение ПЕРЕД закрытием WebSocket
                try:
                    from app.deepgram_service import deepgram_manager
                    await deepgram_manager.remove_connection(session_id)
                    logger.warning(f"[TRANSCRIPTION_FORCE_DISCONNECT] Removed Deepgram connection for session {session_id}")
                except Exception as dg_error:
                    logger.error(f"[TRANSCRIPTION_FORCE_DISCONNECT] Error removing Deepgram connection: {dg_error}")
                
                # Устанавливаем флаг принудительного отключения
                self.force_disconnected[session_id] = True
                logger.warning(f"[TRANSCRIPTION_FORCE_DISCONNECT] Set force disconnect flag for session {session_id}")
                
                # Закрываем соединение принудительно
                if not websocket.client_state.name in ['DISCONNECTED', 'CLOSED']:
                    await websocket.close(code=1000, reason=reason)
                    logger.warning(f"[TRANSCRIPTION_FORCE_DISCONNECT] Closed WebSocket connection for session {session_id}")
                    
                    # Ждем немного для корректного закрытия
                    import asyncio
                    await asyncio.sleep(0.1)
                else:
                    logger.warning(f"[TRANSCRIPTION_FORCE_DISCONNECT] WebSocket already closed for session {session_id}")
                
                # Проверяем состояние после закрытия
                logger.warning(f"[TRANSCRIPTION_FORCE_DISCONNECT] WebSocket state after close: {websocket.client_state}")
                
            except Exception as e:
                logger.error(f"[TRANSCRIPTION_FORCE_DISCONNECT] Error force disconnecting session {session_id}: {e}")
                import traceback
                logger.error(f"[TRANSCRIPTION_FORCE_DISCONNECT] Traceback: {traceback.format_exc()}")
            finally:
                # Always disconnect from our internal tracking
                self.disconnect(session_id)
                logger.warning(f"[TRANSCRIPTION_FORCE_DISCONNECT] Cleanup completed for session {session_id}")
        else:
            logger.warning(f"[TRANSCRIPTION_FORCE_DISCONNECT] No active connection found for session {session_id}")
            logger.warning(f"[TRANSCRIPTION_FORCE_DISCONNECT] Active connections: {list(self.active_connections.keys())}")
    
    async def send_transcription(self, session_id: int, transcription_data: dict):
        """Отправка транскрипции клиенту"""
        if session_id in self.active_connections:
            try:
                await self.active_connections[session_id].send_text(json.dumps(transcription_data))
                logger.debug(f"Transcription sent to session {session_id}")
                
                # Отладочное логирование
                logger.info(f"Transcription data received: {transcription_data}")
                
                # Сохраняем только ФИНАЛЬНЫЕ транскрипции в SessionMessage
                # Deepgram отправляет текст в поле 'text', а не 'transcript'
                if (transcription_data.get('text') and 
                    transcription_data.get('text').strip() and 
                    transcription_data.get('is_final', False)):
                    logger.info(f"Calling save_transcription_message for FINAL session {session_id}")
                    await self.save_transcription_message(session_id, transcription_data)
                elif transcription_data.get('text') and not transcription_data.get('is_final', False):
                    logger.debug(f"Skipping intermediate transcription for session {session_id}: {transcription_data.get('text')[:50]}...")
                else:
                    logger.warning(f"No text in transcription_data: {transcription_data}")
                    
            except Exception as e:
                logger.error(f"Failed to send transcription to session {session_id}: {e}")
                
    async def save_transcription_message(self, session_id: int, transcription_data: dict):
        """Сохранение только финальных транскрипций в SessionMessage"""
        try:
            # Deepgram отправляет текст в поле 'text', а не 'transcript'
            transcript_text = transcription_data.get('text', '').strip()
            is_final = transcription_data.get('is_final', False)
            
            # Сохраняем только финальные транскрипции
            if not transcript_text or not is_final:
                logger.debug(f"Skipping non-final or empty transcription for session {session_id}")
                return
                
            db = next(get_db())
            try:
                # Сохраняем транскрипцию как сообщение типа 'transcription'
                transcription_message = SessionMessage(
                    session_id=session_id,
                    message_type="transcription",
                    content=transcript_text,
                    created_at=datetime.now()
                )
                db.add(transcription_message)
                db.commit()
                
                logger.info(f"FINAL transcription saved for session {session_id}: {transcript_text[:50]}...")
                
                # Обновляем активность сессии при получении финальной транскрипции интервьюера
                await activity_manager.update_activity(session_id)
                
            finally:
                db.close()
                
        except Exception as e:
            logger.error(f"Failed to save transcription for session {session_id}: {e}")
            import traceback
            logger.error(traceback.format_exc())
            
    async def save_audio_chunk(self, session_id: int, audio_data: bytes, user_id: int) -> Optional[str]:
        """Сохранение аудио чанка в файл (для отладки/бэкапа)"""
        try:
            # Создаем путь к папке chunks
            chunks_dir = Path(f"app/user_data/users/{user_id}/sessions/{session_id}/chunks")
            chunks_dir.mkdir(parents=True, exist_ok=True)
            
            # Генерируем имя файла
            timestamp = int(datetime.now().timestamp() * 1000)  # миллисекунды
            sequence = self.sequence_counters.get(session_id, 0)
            self.sequence_counters[session_id] = sequence + 1
            
            filename = f"chunk_{timestamp}_{sequence}.wav"
            file_path = chunks_dir / filename
            
            # Сохраняем бинарные данные (для отладки)
            with open(file_path, 'wb') as f:
                f.write(audio_data)
                
            logger.debug(f"Audio chunk saved: {filename} ({len(audio_data)} bytes)")
            return filename
            
        except Exception as e:
            logger.error(f"Failed to save audio chunk: {e}")
            return None

# Singleton instance
transcription_manager = TranscriptionWebSocketManager()

async def validate_transcription_session(session_id: int, token: str) -> tuple[Session, User]:
    """Валидация сессии и токена для транскрипции"""
    try:
        # Получаем пользователя по токену (как в websocket_chat.py)
        db = next(get_db())
        try:
            # Эфемерный WS токен с fallback на legacy
            try:
                user_id_from_token = verify_ws_token(token, session_id, "transcription")
                user = db.query(User).filter(User.id == user_id_from_token).first()
            except ValueError:
                user = get_user_from_token(token, db)
            if not user:
                raise HTTPException(status_code=401, detail="Invalid token")
            
            # Получаем сессию из базы данных
            session = db.query(Session).filter(
                Session.id == session_id,
                Session.user_guid == user.id,
                Session.is_active == True
            ).first()
            
            if not session:
                raise HTTPException(status_code=404, detail="Active session not found")
                
            return session, user
            
        finally:
            db.close()
            
    except Exception as e:
        logger.error(f"Session validation failed: {e}")
        raise HTTPException(status_code=401, detail="Session validation failed")
            
    except Exception as e:
        logger.error(f"Session validation failed: {e}")
        raise HTTPException(status_code=401, detail="Session validation failed")

async def transcription_websocket_endpoint(websocket: WebSocket, session_id: int, token: str = Query(None)):
    """WebSocket эндпоинт для транскрипции"""
    logger.info(f"=== WebSocket transcription endpoint called: session_id={session_id}, token_param={token[:20] if token else 'None'}... ===")
    logger.info(f"WebSocket client: {websocket.client}")
    
    try:
        # Извлекаем токен из query параметра или cookie
        auth_token = token
        if not auth_token:
            # Пытаемся получить токен из cookie
            cookies = websocket.headers.get('cookie', '')
            for cookie in cookies.split(';'):
                cookie = cookie.strip()
                if cookie.startswith('authToken='):
                    auth_token = cookie.split('=', 1)[1]
                    logger.info(f"Using authToken from cookie: {auth_token[:20]}...")
                    break
            
            if not auth_token:
                logger.error("No token provided in query param or cookie")
                await websocket.close(code=1008, reason="No authentication token")
                return
        
        # Валидация сессии и токена
        session, user = await validate_transcription_session(session_id, auth_token)
        
        # Проверяем лимиты concurrent connections ПЕРЕД подключением
        allowed, reason = await connection_manager.check_concurrent_limits(user.id, "transcription", session_id)
        if not allowed:
            logger.warning(f"Transcription connection denied for user {user.id}, session {session_id}: {reason}")
            await websocket.close(code=WSCloseCode.CONNECTION_LIMIT_EXCEEDED, reason=f"Concurrent connection limit: {reason}")
            return
        
        # Проверяем минуты ПЕРЕД подключением
        if not await minutes_manager.can_start_session(user.id):
            current_minutes = await minutes_manager.check_user_minutes(user.id)
            logger.warning(f"User {user.id} has insufficient minutes ({current_minutes}) for transcription session {session_id}")
            
            await websocket.accept()
            notification = InsufficientMinutesNotification(
                message=f"Insufficient minutes to start transcription. Current: {current_minutes}, required: 1",
                current_minutes=current_minutes,
                required_minutes=1
            )
            await transcription_manager.send_minutes_notification(session_id, notification.dict())
            await websocket.close(code=WSCloseCode.INSUFFICIENT_MINUTES, reason="Insufficient minutes")
            return
        
        # Проверяем, что нет активного соединения для этой сессии
        if session_id in transcription_manager.active_connections:
            await websocket.close(code=WSCloseCode.CONNECTION_ALREADY_EXISTS, reason="Session already has active transcription connection")
            return
            
        # Подключаемся
        await transcription_manager.connect(websocket, session_id, user.id)
        
        # Регистрируем соединение в connection manager
        connection_registered = await connection_manager.register_connection(user.id, "transcription", session_id, websocket)
        if not connection_registered:
            logger.error(f"Failed to register transcription connection for user {user.id}, session {session_id}")
            await websocket.close(code=WSCloseCode.CONNECTION_REGISTRATION_FAILED, reason="Connection registration failed")
            return
            
        # Запускаем heartbeat мониторинг
        await heartbeat_manager.start_monitoring(websocket, session_id, "transcription")
        
        # Начинаем отслеживание минут для сессии (transcription)
        async def disconnect_callback(s_id: int, reason: str):
            logger.warning(f"[TRANSCRIPTION_CALLBACK] Disconnect callback called for session {s_id}, reason: {reason}")
            await transcription_manager.force_disconnect(s_id, reason)
            logger.warning(f"[TRANSCRIPTION_CALLBACK] Disconnect callback completed for session {s_id}")
        
        session_started = await minutes_manager.start_session(
            user.id, 
            session_id,
            connection_type="transcription",
            disconnect_callback=disconnect_callback
        )
        if not session_started:
            logger.error(f"Failed to start minutes tracking for user {user.id}, transcription session {session_id}")
            await transcription_manager.force_disconnect(session_id, "failed_to_start_tracking")
            return
        
        logger.info(f"Started minutes tracking for user {user.id}, transcription session {session_id}")
        
        # Начинаем мониторинг активности сессии
        async def activity_websocket_callback(notification_json: str):
            """Callback для отправки уведомлений о неактивности через WebSocket"""
            try:
                if session_id in transcription_manager.active_connections:
                    await transcription_manager.active_connections[session_id].send_text(notification_json)
                    logger.info(f"Activity notification sent to transcription session {session_id}")
            except Exception as e:
                logger.error(f"Error sending activity notification to transcription session {session_id}: {e}")
        
        await activity_manager.register_session(session_id, activity_websocket_callback, connection_type="transcription")
        logger.info(f"Started activity monitoring for transcription session {session_id}")
        
        # Создаем коллбэки для Deepgram
        def on_transcription(transcription_data: dict):
            """Коллбэк для получения транскрипции от Deepgram"""
            logger.info(f"Deepgram transcription callback called: {transcription_data}")
            asyncio.create_task(transcription_manager.send_transcription(session_id, transcription_data))
        
        def on_error(error_message: str):
            """Коллбэк для обработки ошибок Deepgram"""
            asyncio.create_task(transcription_manager.send_error(websocket, f"Deepgram error: {error_message}"))
        
        # Создаем Deepgram соединение
        deepgram_service = await deepgram_manager.create_connection(
            session_id=session_id,
            on_transcription=on_transcription,
            on_error=on_error
        )
        
        # Подключаемся к Deepgram
        deepgram_connected = await deepgram_service.connect()
        
        if not deepgram_connected:
            await transcription_manager.send_error(websocket, "Failed to connect to Deepgram")
            await websocket.close(code=WSCloseCode.DEEPGRAM_CONNECTION_FAILED, reason="Deepgram connection failed")
            return
        
        logger.info(f"Deepgram connection established for session {session_id}")
        logger.info(f"Transcription WebSocket established for session {session_id}")
        
        while True:
            try:
                # Проверяем флаг принудительного отключения перед каждым циклом
                if transcription_manager.force_disconnected.get(session_id, False):
                    logger.warning(f"[TRANSCRIPTION_WS] Force disconnect flag detected for session {session_id}, breaking loop")
                    break
                
                # Проверяем состояние WebSocket перед receive (защита от heartbeat timeout)
                if websocket.client_state.name in ['DISCONNECTED', 'DISCONNECTING']:
                    logger.warning(f"[TRANSCRIPTION_WS] WebSocket in {websocket.client_state.name} state for session {session_id}, breaking loop")
                    break
                
                # Проверяем, что сессия все еще активна в базе данных
                db_check = next(get_db())
                try:
                    session_check = db_check.query(Session).filter(
                        Session.id == session_id,
                        Session.is_active == True
                    ).first()
                    
                    if not session_check:
                        logger.warning(f"[TRANSCRIPTION_WS] Session {session_id} is no longer active in database, breaking loop")
                        await transcription_manager.send_error(websocket, "Session has been closed")
                        break
                finally:
                    db_check.close()
                
                # Получаем данные от фронтенда (может быть текст или байты)
                message = await websocket.receive()
                
                # Обрабатываем текстовые сообщения (ping/pong)
                if "text" in message:
                    try:
                        text_data = json.loads(message["text"])
                        message_type = text_data.get("type")
                        
                        if message_type == "pong":
                            # Обрабатываем pong для heartbeat мониторинга
                            await heartbeat_manager.on_pong_received("transcription", session_id)
                            logger.debug(f"Pong received from transcription session {session_id}")
                            continue
                        else:
                            logger.warning(f"Unknown text message type from transcription session {session_id}: {message_type}")
                            continue
                    except json.JSONDecodeError as e:
                        logger.error(f"Invalid JSON in text message from transcription session {session_id}: {e}")
                        continue
                    except Exception as e:
                        logger.error(f"Error processing text message from transcription session {session_id}: {e}")
                        continue
                
                # Обрабатываем бинарные данные (аудио)
                if "bytes" not in message:
                    logger.warning(f"Received message without bytes from transcription session {session_id}")
                    continue
                    
                audio_data = message["bytes"]
                
                # Валидация WebSocket frame size
                frame_valid, frame_error = payload_validator.validate_frame_size(audio_data, session_id)
                if not frame_valid:
                    logger.error(f"Invalid frame size for transcription session {session_id}: {frame_error}")
                    await websocket.close(code=WSCloseCode.PAYLOAD_FRAME_TOO_LARGE, reason="Frame too large")
                    break
                    
                # Валидация audio chunk
                audio_valid, audio_error = payload_validator.validate_audio_chunk(audio_data, session_id)
                if not audio_valid:
                    logger.warning(f"Invalid audio chunk for session {session_id}: {audio_error}")
                    await transcription_manager.send_error(websocket, f"Invalid audio chunk: {audio_error}")
                    continue
                
                # Еще раз проверяем флаг после получения данных
                if transcription_manager.force_disconnected.get(session_id, False):
                    logger.warning(f"[TRANSCRIPTION_WS] Force disconnect flag detected after receive for session {session_id}, breaking loop")
                    break

                # Rate limit check for transcription chunks
                allowed, reason, hard = ws_rate_limiter.check_transcription_chunk(session_id, len(audio_data))
                if not allowed and hard:
                    await transcription_manager.send_error(websocket, "Rate limit exceeded for transcription stream")
                    await transcription_manager.force_disconnect(session_id, "rate_limit_exceeded")
                    break
                elif reason == "soft_limit_exceeded":
                    await transcription_manager.send_error(websocket, "Высокая частота/объем аудио, возможна задержка обработки")
                
                # Сохраняем чанк для отладки/бэкапа (опционально)
                filename = await transcription_manager.save_audio_chunk(session_id, audio_data, user.id)
                
                # Получаем соединение с Deepgram для этой сессии
                deepgram_service = await deepgram_manager.get_connection(session_id)
                
                if deepgram_service:
                    # Отправляем аудио-данные в Deepgram через очередь
                    await deepgram_service.send_audio(audio_data)
                    logger.debug(f"Audio chunk sent to Deepgram for session {session_id}")
                else:
                    logger.warning(f"No Deepgram connection found for session {session_id}")
                    
            except WebSocketDisconnect:
                logger.info(f"Transcription WebSocket disconnected for session {session_id}")
                break
                
            except RuntimeError as e:
                # Обрабатываем ошибку "Cannot call receive once a disconnect message has been received"
                if "disconnect message" in str(e).lower():
                    logger.warning(f"Transcription WebSocket already disconnected for session {session_id}: {e}")
                    break
                else:
                    logger.error(f"Runtime error in transcription loop for session {session_id}: {e}")
                    break
                
            except Exception as e:
                logger.error(f"Error processing audio chunk: {e}")
                # Проверяем состояние WebSocket перед отправкой ошибки
                if websocket.client_state.name not in ['DISCONNECTED', 'DISCONNECTING']:
                    await transcription_manager.send_error(websocket, f"Error processing audio chunk: {str(e)}")
                else:
                    logger.warning(f"Cannot send error to disconnected WebSocket for session {session_id}")
                
    except HTTPException as e:
        await websocket.close(code=1008, reason=e.detail)
        
    except Exception as e:
        logger.error(f"Transcription WebSocket error: {e}")
        await websocket.close(code=1011, reason="Internal server error")
        
    finally:
        # Завершаем отслеживание минут для сессии (transcription)
        if 'user' in locals() and 'session_id' in locals():
            await minutes_manager.end_session(user.id, session_id, connection_type="transcription")
            await activity_manager.unregister_session(session_id, connection_type="transcription")
            logger.info(f"Ended minutes tracking and activity monitoring for user {user.id}, transcription session {session_id}")
        
        # Останавливаем heartbeat мониторинг
        if 'session_id' in locals():
            await heartbeat_manager.stop_monitoring("transcription", session_id)
            
        # Отключаем соединение от connection manager
        if 'session_id' in locals():
            await connection_manager.unregister_connection("transcription", session_id)
            
        # Очищаем payload validator данные
        if 'session_id' in locals():
            payload_validator.cleanup_session(session_id)
        
        # Отключаем Deepgram соединение
        await deepgram_manager.remove_connection(session_id)
        transcription_manager.disconnect(session_id)
        logger.info(f"Transcription WebSocket cleanup completed for session {session_id}")

def cleanup_session_chunks(session_id: int, user_id: int):
    """Очистка аудио чанков при закрытии сессии"""
    try:
        chunks_dir = Path(f"app/user_data/users/{user_id}/sessions/{session_id}/chunks")
        
        if chunks_dir.exists():
            # Удаляем все файлы в папке chunks
            for chunk_file in chunks_dir.glob("*.wav"):
                chunk_file.unlink()
                
            # Удаляем саму папку chunks если она пуста
            try:
                chunks_dir.rmdir()
                logger.info(f"Chunks directory cleaned for session {session_id}")
            except OSError:
                # Папка не пуста, оставляем как есть
                pass
                
    except Exception as e:
        logger.error(f"Failed to cleanup chunks for session {session_id}: {e}")
