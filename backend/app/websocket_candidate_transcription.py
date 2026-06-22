import json
import logging
import asyncio
import time
from datetime import datetime
from pathlib import Path
from typing import Optional, Dict
from fastapi import WebSocket, WebSocketDisconnect, HTTPException, Query
from app.db import get_db
from app.auth import get_user_from_token
from app.ws_security.token_service import verify_ws_token
from app.ws_security import connection_manager, heartbeat_manager, payload_validator, WSCloseCode
from app.models import Session, User, SessionMessage
from app.deepgram_service import deepgram_manager
from app.minutes_manager import minutes_manager
from app.schemas import InsufficientMinutesNotification, SessionForcedEndNotification
from app.amplitude_service import AmplitudeService
from app.amplitude_schemas import CandidateTranscriptionStartedEvent

logger = logging.getLogger(__name__)

# Инициализируем Amplitude service
amplitude_service = AmplitudeService()

class CandidateTranscriptionWebSocketManager:
    def __init__(self):
        self.active_connections: Dict[int, WebSocket] = {}
        self.sequence_counters: Dict[int, int] = {}
        self.force_disconnected: Dict[int, bool] = {}  # Флаг принудительного отключения
        
    async def connect(self, websocket: WebSocket, session_id: int, user_id: int):
        """Подключение WebSocket для кандидатской транскрипции"""
        await websocket.accept()
        self.active_connections[session_id] = websocket
        self.sequence_counters[session_id] = 0
        self.force_disconnected[session_id] = False  # Сбрасываем флаг
        logger.info(f"Candidate transcription WebSocket connected for session {session_id}")
        
        # Отправляем событие в Amplitude
        try:
            candidate_transcription_event = CandidateTranscriptionStartedEvent(
                user_id=str(user_id),
                session_id=session_id
            )
            await amplitude_service.track_event_schema(candidate_transcription_event)
            logger.info(f"Candidate transcription started tracked in Amplitude for session {session_id}")
        except Exception as e:
            logger.error(f"Failed to track candidate transcription start in Amplitude for session {session_id}: {str(e)}")
        
    def disconnect(self, session_id: int):
        """Отключение WebSocket для кандидатской транскрипции"""
        if session_id in self.active_connections:
            del self.active_connections[session_id]
        if session_id in self.sequence_counters:
            del self.sequence_counters[session_id]
        if session_id in self.force_disconnected:
            del self.force_disconnected[session_id]
        logger.info(f"Candidate transcription WebSocket disconnected for session {session_id}")
        
    async def send_error(self, websocket: WebSocket, error_message: str, session_id: int = None):
        """Отправка ошибки клиенту с защитой от бесконечного цикла"""
        try:
            # Проверяем состояние WebSocket перед отправкой
            if websocket.client_state.name in ['DISCONNECTED', 'CLOSED', 'CLOSING']:
                logger.warning(f"WebSocket already closed/closing for session {session_id}, skipping error send")
                return
                
            # Проверяем флаг принудительного отключения
            if session_id and self.force_disconnected.get(session_id, False):
                logger.warning(f"Session {session_id} force disconnected, skipping error send")
                return
                
            await websocket.send_text(json.dumps({
                "type": "error",
                "message": error_message
            }))
        except Exception as e:
            # НЕ ЛОГИРУЕМ ошибки отправки если WebSocket уже закрыт - это нормально
            if "close message has been sent" not in str(e) and "WebSocket is not connected" not in str(e):
                logger.error(f"Failed to send error message to session {session_id}: {e}")
            else:
                logger.debug(f"WebSocket already closed for session {session_id}, cannot send error: {e}")
    
    async def send_minutes_notification(self, session_id: int, notification: dict):
        """Отправка уведомлений о минутах"""
        if session_id in self.active_connections:
            try:
                await self.active_connections[session_id].send_text(json.dumps(notification))
            except Exception as e:
                logger.error(f"Error sending minutes notification to candidate session {session_id}: {e}")
    
    async def force_disconnect(self, session_id: int, reason: str = "insufficient_minutes"):
        """Принудительное отключение WebSocket соединения"""
        logger.warning(f"[CANDIDATE_FORCE_DISCONNECT] Called for session {session_id}, reason: {reason}")
        
        if session_id in self.active_connections:
            logger.warning(f"[CANDIDATE_FORCE_DISCONNECT] Found active connection for session {session_id}")
            websocket = self.active_connections[session_id]
            
            try:
                # Проверяем состояние WebSocket
                logger.warning(f"[CANDIDATE_FORCE_DISCONNECT] WebSocket state before close: {websocket.client_state}")
                
                # Отправляем уведомление о принудительном отключении
                notification = SessionForcedEndNotification(reason=reason)
                await self.send_minutes_notification(session_id, notification.dict())
                logger.warning(f"[CANDIDATE_FORCE_DISCONNECT] Sent notification to session {session_id}")
                
                # Принудительно завершаем Deepgram соединение ПЕРЕД закрытием WebSocket
                try:
                    from app.deepgram_service import deepgram_manager
                    candidate_session_key = f"candidate_{session_id}"
                    await deepgram_manager.remove_connection(candidate_session_key)
                    logger.warning(f"[CANDIDATE_FORCE_DISCONNECT] Removed Deepgram connection for candidate session {session_id}")
                except Exception as dg_error:
                    logger.error(f"[CANDIDATE_FORCE_DISCONNECT] Error removing Deepgram connection: {dg_error}")
                
                # Устанавливаем флаг принудительного отключения
                self.force_disconnected[session_id] = True
                logger.warning(f"[CANDIDATE_FORCE_DISCONNECT] Set force disconnect flag for session {session_id}")
                
                # Закрываем соединение принудительно
                if not websocket.client_state.name in ['DISCONNECTED', 'CLOSED']:
                    await websocket.close(code=1000, reason=reason)
                    logger.warning(f"[CANDIDATE_FORCE_DISCONNECT] Closed WebSocket connection for session {session_id}")
                    
                    # Ждем немного для корректного закрытия
                    import asyncio
                    await asyncio.sleep(0.1)
                else:
                    logger.warning(f"[CANDIDATE_FORCE_DISCONNECT] WebSocket already closed for session {session_id}")
                
                # Проверяем состояние после закрытия
                logger.warning(f"[CANDIDATE_FORCE_DISCONNECT] WebSocket state after close: {websocket.client_state}")
                
            except Exception as e:
                logger.error(f"[CANDIDATE_FORCE_DISCONNECT] Error force disconnecting session {session_id}: {e}")
                import traceback
                logger.error(f"[CANDIDATE_FORCE_DISCONNECT] Traceback: {traceback.format_exc()}")
            finally:
                # Always disconnect from our internal tracking
                self.disconnect(session_id)
                logger.warning(f"[CANDIDATE_FORCE_DISCONNECT] Cleanup completed for session {session_id}")
        else:
            logger.warning(f"[CANDIDATE_FORCE_DISCONNECT] No active connection found for session {session_id}")
            logger.warning(f"[CANDIDATE_FORCE_DISCONNECT] Active connections: {list(self.active_connections.keys())}")
            
    async def save_audio_chunk(self, session_id: int, audio_data: bytes, user_id: int) -> Optional[str]:
        """Сохранение аудио чанка кандидата в файл (для отладки/бэкапа)"""
        try:
            # Создаем путь к папке candidate_chunks
            chunks_dir = Path(f"app/user_data/users/{user_id}/sessions/{session_id}/candidate_chunks")
            chunks_dir.mkdir(parents=True, exist_ok=True)
            
            # Генерируем имя файла
            timestamp = int(datetime.now().timestamp() * 1000)  # миллисекунды
            sequence = self.sequence_counters.get(session_id, 0)
            self.sequence_counters[session_id] = sequence + 1
            
            filename = f"candidate_chunk_{timestamp}_{sequence}.wav"
            file_path = chunks_dir / filename
            
            # Сохраняем бинарные данные (для отладки)
            with open(file_path, 'wb') as f:
                f.write(audio_data)
                
            logger.debug(f"Candidate audio chunk saved: {filename} ({len(audio_data)} bytes)")
            return filename
            
        except Exception as e:
            logger.error(f"Failed to save candidate audio chunk: {e}")
            return None

    async def save_candidate_transcription(self, session_id: int, transcription_data: dict):
        """Сохранение только финальных кандидатских транскрипций в SessionMessage"""
        try:
            # Извлекаем текст транскрипции - Deepgram отправляет в поле 'text'
            transcript_text = transcription_data.get('text', '').strip()
            is_final = transcription_data.get('is_final', False)
            
            # Сохраняем только финальные транскрипции
            if not transcript_text or not is_final:
                logger.debug(f"Skipping non-final or empty candidate transcription for session {session_id}")
                return
                
            db = next(get_db())
            try:
                # Сохраняем транскрипцию как сообщение типа 'candidate_trans' (сокращенно для БД)
                transcription_message = SessionMessage(
                    session_id=session_id,
                    message_type="candidate_trans",
                    content=transcript_text,
                    created_at=datetime.now()
                )
                db.add(transcription_message)
                db.commit()
                
                logger.info(f"FINAL candidate transcription saved for session {session_id}: {transcript_text[:50]}...")
                
            finally:
                db.close()
                
        except Exception as e:
            logger.error(f"Failed to save candidate transcription for session {session_id}: {e}")
            import traceback
            logger.error(traceback.format_exc())

# Singleton instance
candidate_transcription_manager = CandidateTranscriptionWebSocketManager()

async def validate_candidate_transcription_session(session_id: int, token: str) -> tuple[Session, User]:
    """Валидация сессии и токена для кандидатской транскрипции"""
    try:
        # Получаем пользователя по токену
        db = next(get_db())
        try:
            try:
                user_id_from_token = verify_ws_token(token, session_id, "candidate-transcription")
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
        logger.error(f"Candidate transcription session validation failed: {e}")
        raise HTTPException(status_code=401, detail="Session validation failed")

async def candidate_transcription_websocket_endpoint(websocket: WebSocket, session_id: int, token: str = Query(None)):
    """WebSocket эндпоинт для кандидатской транскрипции"""
    logger.info(f"=== Candidate transcription WebSocket endpoint called: session_id={session_id}, token_param={token[:20] if token else 'None'}... ===")
    logger.info(f"WebSocket client: {websocket.client}")
    logger.info(f"WebSocket headers: {dict(websocket.headers)}")
    
    try:
        # Извлекаем токен из query параметра или cookie
        auth_token = token
        if not auth_token:
            logger.info("No token in query param, checking cookies...")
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
        else:
            logger.info(f"Using token from query param: {auth_token[:20]}...")
        
        # Валидация сессии и токена
        logger.info(f"Validating session {session_id} and token...")
        session, user = await validate_candidate_transcription_session(session_id, auth_token)
        logger.info(f"✅ Session validated successfully. User: {user.guid}, Session: {session_id}")
        
        # Проверяем лимиты concurrent connections ПЕРЕД подключением
        allowed, reason = await connection_manager.check_concurrent_limits(user.id, "candidate-transcription", session_id)
        if not allowed:
            logger.warning(f"Candidate transcription connection denied for user {user.id}, session {session_id}: {reason}")
            await websocket.close(code=WSCloseCode.CONNECTION_LIMIT_EXCEEDED, reason=f"Concurrent connection limit: {reason}")
            return
        
        # Candidate transcription - вспомогательный сервис
        # Проверяем минуты, если у пользователя нет других активных сессий
        user_sessions = await minutes_manager.get_user_active_sessions(user.id)
        if not user_sessions:
            # Если у пользователя нет активных сессий, проверяем минуты
            if not await minutes_manager.can_start_session(user.id):
                current_minutes = await minutes_manager.check_user_minutes(user.id)
                logger.warning(f"User {user.id} has insufficient minutes ({current_minutes}) and no active sessions for candidate transcription session {session_id}")
                await websocket.accept()
                await websocket.send_text(json.dumps({
                    "type": "error", 
                    "message": f"Insufficient minutes for candidate transcription. Current: {current_minutes}, required: 1"
                }))
                await websocket.close(code=WSCloseCode.INSUFFICIENT_MINUTES, reason="Insufficient minutes")
                return
        
        logger.info(f"User {user.id} connecting to candidate transcription session {session_id} (independent auxiliary service)")
        
        # Проверяем, что нет активного соединения для этой сессии
        if session_id in candidate_transcription_manager.active_connections:
            await websocket.close(code=WSCloseCode.CONNECTION_ALREADY_EXISTS, reason="Session already has active candidate transcription connection")
            return
            
        # Подключаемся
        await candidate_transcription_manager.connect(websocket, session_id, user.id)
        
        # Регистрируем соединение в connection manager
        connection_registered = await connection_manager.register_connection(user.id, "candidate-transcription", session_id, websocket)
        if not connection_registered:
            logger.error(f"Failed to register candidate transcription connection for user {user.id}, session {session_id}")
            await websocket.close(code=WSCloseCode.CONNECTION_REGISTRATION_FAILED, reason="Connection registration failed")
            return
            
        # Запускаем heartbeat мониторинг
        await heartbeat_manager.start_monitoring(websocket, session_id, "candidate-transcription")
        
        # Начинаем отслеживание минут для сессии (candidate - не влияет на списание)
        async def disconnect_callback(s_id: int, reason: str):
            logger.warning(f"[CANDIDATE_CALLBACK] Disconnect callback called for session {s_id}, reason: {reason}")
            await candidate_transcription_manager.force_disconnect(s_id, reason)
            logger.warning(f"[CANDIDATE_CALLBACK] Disconnect callback completed for session {s_id}")
        
        session_started = await minutes_manager.start_session(
            user.id, 
            session_id,
            connection_type="candidate",
            disconnect_callback=disconnect_callback
        )
        # Candidate connection всегда успешно стартует (не зависит от минут)
        logger.info(f"Started tracking for user {user.id}, candidate transcription session {session_id} (no minutes deduction)")
        
        # Создаем коллбэки для Deepgram
        def on_candidate_transcription(transcription_data: dict):
            """Коллбэк для получения транскрипции от Deepgram (кандидат)"""
            # Проверяем, что данные не пустые
            if not transcription_data:
                logger.debug("Empty candidate transcription data received")
                return
            
            # Проверяем тип сообщения
            message_type = transcription_data.get('type', 'unknown')
            
            if message_type == 'transcription':
                # Обрабатываем транскрипцию
                if 'text' in transcription_data:
                    transcription_text = transcription_data['text']
                    is_final = transcription_data.get('is_final', False)
                    
                    if transcription_text.strip() and is_final:  # Сохраняем только финальные транскрипции
                        logger.info(f"FINAL candidate transcription received: {transcription_text}")
                        # Сохраняем только финальные транскрипции кандидата
                        asyncio.create_task(candidate_transcription_manager.save_candidate_transcription(
                            session_id, transcription_data
                        ))
                    elif transcription_text.strip() and not is_final:
                        logger.debug(f"Skipping intermediate candidate transcription: {transcription_text[:50]}...")
                    else:
                        logger.debug("Empty candidate transcription text received")
                else:
                    logger.warning(f"No text field in candidate transcription data: {transcription_data}")
            elif message_type == 'status':
                # Обрабатываем статус-сообщения
                status = transcription_data.get('status', 'unknown')
                logger.debug(f"Candidate transcription status: {status}")
            else:
                logger.debug(f"Unknown candidate transcription message type: {message_type}, data: {transcription_data}")
        
        def on_candidate_error(error_message: str):
            """Коллбэк для обработки ошибок Deepgram (кандидат)"""
            logger.error(f"Candidate transcription Deepgram error: {error_message}")
            asyncio.create_task(candidate_transcription_manager.send_error(websocket, f"Deepgram error: {error_message}", session_id))
        
        # Создаем уникальный ключ для кандидатской транскрипции
        candidate_session_key = f"candidate_{session_id}"
        
        # Создаем Deepgram соединение для кандидата
        deepgram_service = await deepgram_manager.create_connection(
            session_id=candidate_session_key,
            on_transcription=on_candidate_transcription,
            on_error=on_candidate_error
        )
        
        # Подключаемся к Deepgram
        deepgram_connected = await deepgram_service.connect()
        
        if not deepgram_connected:
            await candidate_transcription_manager.send_error(websocket, "Failed to connect to Deepgram", session_id)
            await websocket.close(code=WSCloseCode.DEEPGRAM_CONNECTION_FAILED, reason="Deepgram connection failed")
            return
        
        logger.info(f"Candidate Deepgram connection established for session {session_id}")
        logger.info(f"Candidate transcription WebSocket established for session {session_id}")
        
        while True:
            try:
                # Проверяем флаг принудительного отключения перед каждым циклом
                if candidate_transcription_manager.force_disconnected.get(session_id, False):
                    logger.warning(f"[CANDIDATE_WS] Force disconnect flag detected for session {session_id}, breaking loop")
                    break
                
                # Проверяем состояние WebSocket перед receive (защита от heartbeat timeout)
                if websocket.client_state.name in ['DISCONNECTED', 'DISCONNECTING']:
                    logger.warning(f"[CANDIDATE_WS] WebSocket in {websocket.client_state.name} state for session {session_id}, breaking loop")
                    break
                
                # Получаем данные от фронтенда (может быть текст или байты)
                message = await websocket.receive()
                
                # Обрабатываем текстовые сообщения (ping от heartbeat или JSON от клиента)
                if "text" in message:
                    text_content = message["text"]
                    
                    # Пробуем распарсить как JSON
                    try:
                        text_data = json.loads(text_content)
                        message_type = text_data.get("type")
                        
                        if message_type == "pong":
                            # Клиент отправил pong в ответ на ping от HeartbeatMonitor
                            await heartbeat_manager.on_pong_received("candidate-transcription", session_id)
                            logger.debug(f"Pong received from candidate transcription session {session_id}")
                            continue
                        else:
                            logger.warning(f"Unknown text message type from candidate session {session_id}: {message_type}")
                            continue
                    except json.JSONDecodeError:
                        logger.debug(f"Non-JSON text message from candidate session {session_id}: {text_content[:50]}")
                        continue
                    except Exception as e:
                        logger.error(f"Error processing text message from candidate session {session_id}: {e}")
                        continue
                
                # Обрабатываем бинарные данные (аудио)
                if "bytes" not in message:
                    logger.warning(f"Received message without bytes from candidate session {session_id}")
                    continue
                    
                audio_data = message["bytes"]
                
                # Валидация WebSocket frame size
                frame_valid, frame_error = payload_validator.validate_frame_size(audio_data, session_id)
                if not frame_valid:
                    logger.error(f"Invalid frame size for candidate transcription session {session_id}: {frame_error}")
                    await websocket.close(code=WSCloseCode.PAYLOAD_FRAME_TOO_LARGE, reason="Frame too large")
                    break
                    
                # Валидация audio chunk
                audio_valid, audio_error = payload_validator.validate_audio_chunk(audio_data, session_id)
                if not audio_valid:
                    logger.warning(f"Invalid audio chunk for candidate session {session_id}: {audio_error}")
                    await candidate_transcription_manager.send_error(websocket, f"Invalid audio chunk: {audio_error}", session_id)
                    continue
                
                # Еще раз проверяем флаг после получения данных
                if candidate_transcription_manager.force_disconnected.get(session_id, False):
                    logger.warning(f"[CANDIDATE_WS] Force disconnect flag detected after receive for session {session_id}, breaking loop")
                    break
                
                # Логируем информацию о полученном аудио
                logger.info(f"Received candidate audio chunk for session {session_id}: {len(audio_data)} bytes")
                
                # Сохраняем чанк кандидата для отладки/бэкапа
                filename = await candidate_transcription_manager.save_audio_chunk(session_id, audio_data, user.id)
                
                # Получаем соединение с Deepgram для кандидата
                deepgram_service = await deepgram_manager.get_connection(candidate_session_key)
                
                if deepgram_service:
                    # Отправляем аудио-данные в Deepgram через очередь
                    await deepgram_service.send_audio(audio_data)
                    logger.info(f"Candidate audio chunk ({len(audio_data)} bytes) sent to Deepgram for session {session_id}")
                else:
                    logger.warning(f"No Deepgram connection found for candidate session {session_id}")
                    
            except WebSocketDisconnect:
                logger.info(f"Candidate transcription WebSocket disconnected for session {session_id}")
                break
                
            except RuntimeError as e:
                # Обрабатываем ошибку "Cannot call receive once a disconnect message has been received"
                if "disconnect message" in str(e).lower():
                    logger.warning(f"Candidate WebSocket already disconnected for session {session_id}: {e}")
                    break
                else:
                    logger.error(f"Runtime error in candidate transcription loop for session {session_id}: {e}")
                    break
                
            except Exception as e:
                # Проверяем, не является ли это ошибкой закрытого WebSocket
                if candidate_transcription_manager.force_disconnected.get(session_id, False):
                    logger.warning(f"[CANDIDATE_WS] Session {session_id} was force disconnected, stopping processing")
                    break
                    
                error_msg = str(e)
                # НЕ пытаемся отправить ошибку если WebSocket уже закрыт
                if "WebSocket is not connected" in error_msg or "close message has been sent" in error_msg:
                    logger.warning(f"WebSocket closed for session {session_id}, stopping audio processing: {error_msg}")
                    break
                else:
                    logger.error(f"Error processing candidate audio chunk for session {session_id}: {e}")
                    # Проверяем состояние WebSocket перед отправкой ошибки
                    if websocket.client_state.name not in ['DISCONNECTED', 'DISCONNECTING']:
                        await candidate_transcription_manager.send_error(websocket, f"Error processing audio chunk: {str(e)}", session_id)
                    else:
                        logger.warning(f"Cannot send error to disconnected WebSocket for candidate session {session_id}")
                
    except HTTPException as e:
        logger.error(f"HTTPException in candidate transcription: {e.detail}")
        await websocket.close(code=1008, reason=e.detail)
        
    except Exception as e:
        logger.error(f"Candidate transcription WebSocket error: {e}", exc_info=True)
        try:
            await websocket.close(code=1011, reason="Internal server error")
        except Exception as close_error:
            logger.error(f"Failed to close websocket after error: {close_error}")
        
    finally:
        # Security cleanup: Остановка heartbeat мониторинга
        if 'session_id' in locals():
            try:
                await heartbeat_manager.stop_monitoring("candidate-transcription", session_id)
                logger.info(f"Heartbeat monitoring stopped for candidate transcription session {session_id}")
            except Exception as e:
                logger.error(f"Error stopping heartbeat monitoring for candidate session {session_id}: {e}")
        
        # Security cleanup: Отключение от connection manager
        if 'session_id' in locals():
            try:
                await connection_manager.unregister_connection("candidate-transcription", session_id)
                logger.info(f"Connection unregistered for candidate transcription session {session_id}")
            except Exception as e:
                logger.error(f"Error unregistering connection for candidate session {session_id}: {e}")
        
        # Security cleanup: Payload validator cleanup
        if 'session_id' in locals():
            try:
                payload_validator.cleanup_session(session_id)
                logger.info(f"Payload validator cleaned up for candidate transcription session {session_id}")
            except Exception as e:
                logger.error(f"Error cleaning up payload validator for candidate session {session_id}: {e}")
        
        # Завершаем отслеживание минут для сессии (candidate)
        if 'user' in locals() and 'session_id' in locals():
            await minutes_manager.end_session(user.id, session_id, connection_type="candidate")
            logger.info(f"Ended minutes tracking for user {user.id}, candidate transcription session {session_id}")
        
        # Отключаем Deepgram соединение
        candidate_session_key = f"candidate_{session_id}"
        await deepgram_manager.remove_connection(candidate_session_key)
        candidate_transcription_manager.disconnect(session_id)
        logger.info(f"Candidate transcription WebSocket cleanup completed for session {session_id}")

def cleanup_candidate_session_chunks(session_id: int, user_id: int):
    """Очистка аудио чанков кандидата при закрытии сессии"""
    try:
        chunks_dir = Path(f"app/user_data/users/{user_id}/sessions/{session_id}/candidate_chunks")
        
        if chunks_dir.exists():
            # Удаляем все файлы в папке candidate_chunks
            for chunk_file in chunks_dir.glob("*.wav"):
                chunk_file.unlink()
                
            # Удаляем саму папку candidate_chunks если она пуста
            try:
                chunks_dir.rmdir()
                logger.info(f"Candidate chunks directory cleaned for session {session_id}")
            except OSError:
                # Папка не пуста, оставляем как есть
                pass
                
    except Exception as e:
        logger.error(f"Failed to cleanup candidate chunks for session {session_id}: {e}")
