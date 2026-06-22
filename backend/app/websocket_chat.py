import json
import logging
import base64
import uuid
import time
from datetime import datetime
from fastapi import WebSocket, WebSocketDisconnect, Depends
from sqlalchemy.orm import Session
from app.db import get_db
from app.models import Session as SessionModel, SessionMessage, User
from app.gemini_service import GeminiService
from app.auth import get_user_from_token
from app.ws_security.token_service import verify_ws_token
from app.minutes_manager import minutes_manager
from app.session_activity_manager import activity_manager
from app.amplitude_service import AmplitudeService
from app.amplitude_schemas import (
    InterviewStartedEvent, AIInteractionEvent, WebSocketDisconnectEvent
)
from app.schemas import InsufficientMinutesNotification, MinutesDeductedNotification, SessionForcedEndNotification, LowMinutesWarningNotification
from app.ws_security import ws_rate_limiter, connection_manager, heartbeat_manager, payload_validator, WSCloseCode

# Инициализируем Amplitude service
amplitude_service = AmplitudeService()
logger = logging.getLogger(__name__)

class WebSocketManager:
    def __init__(self):
        # Активные соединения: {session_id: websocket}
        self.active_connections: dict[int, WebSocket] = {}
        self.force_disconnected: dict[int, bool] = {}  # Флаг принудительного отключения
        self.gemini_service = GeminiService()
    
    async def connect(self, websocket: WebSocket, session_id: int):
        await websocket.accept()
        self.active_connections[session_id] = websocket
        self.force_disconnected[session_id] = False  # Сбрасываем флаг
        logger.info(f"WebSocket connected for session {session_id}")
    
    def disconnect(self, session_id: int):
        if session_id in self.active_connections:
            del self.active_connections[session_id]
        if session_id in self.force_disconnected:
            del self.force_disconnected[session_id]
        logger.info(f"WebSocket disconnected for session {session_id}")
    
    async def send_status(self, session_id: int, status: str, message: str = ""):
        if session_id in self.active_connections:
            try:
                await self.active_connections[session_id].send_text(json.dumps({
                    "type": "status",
                    "status": status,
                    "message": message,
                    "timestamp": datetime.utcnow().isoformat()
                }))
            except Exception as e:
                logger.error(f"Error sending status to session {session_id}: {e}")
    
    async def send_response(self, session_id: int, response: str, message_id: int):
        if session_id in self.active_connections:
            try:
                await self.active_connections[session_id].send_text(json.dumps({
                    "type": "response",
                    "response": response,
                    "message_id": message_id,
                    "timestamp": datetime.utcnow().isoformat()
                }))
            except Exception as e:
                logger.error(f"Error sending response to session {session_id}: {e}")
    
    async def send_response_chunk(self, session_id: int, chunk: str, temp_message_id: str):
        """Отправка части streaming ответа."""
        if session_id in self.active_connections:
            try:
                await self.active_connections[session_id].send_text(json.dumps({
                    "type": "response_chunk",
                    "chunk": chunk,
                    "temp_message_id": temp_message_id,
                    "timestamp": datetime.utcnow().isoformat()
                }))
            except Exception as e:
                logger.error(f"Error sending response chunk to session {session_id}: {e}")
    
    async def send_response_complete(self, session_id: int, final_message_id: int, temp_message_id: str):
        """Уведомление о завершении streaming ответа."""
        if session_id in self.active_connections:
            try:
                await self.active_connections[session_id].send_text(json.dumps({
                    "type": "response_complete",
                    "final_message_id": final_message_id,
                    "temp_message_id": temp_message_id,
                    "timestamp": datetime.utcnow().isoformat()
                }))
            except Exception as e:
                logger.error(f"Error sending response complete to session {session_id}: {e}")
    
    async def send_image_response_chunk(self, session_id: int, chunk: str, temp_message_id: str, image_path: str):
        """Отправка части streaming ответа на изображение."""
        if session_id in self.active_connections:
            try:
                await self.active_connections[session_id].send_text(json.dumps({
                    "type": "image_response_chunk",
                    "chunk": chunk,
                    "temp_message_id": temp_message_id,
                    "image_path": image_path,
                    "timestamp": datetime.utcnow().isoformat()
                }))
            except Exception as e:
                logger.error(f"Error sending image response chunk to session {session_id}: {e}")
    
    async def send_image_response_complete(self, session_id: int, final_message_id: int, temp_message_id: str, image_path: str):
        """Уведомление о завершении streaming ответа на изображение."""
        if session_id in self.active_connections:
            try:
                await self.active_connections[session_id].send_text(json.dumps({
                    "type": "image_response_complete",
                    "final_message_id": final_message_id,
                    "temp_message_id": temp_message_id,
                    "image_path": image_path,
                    "timestamp": datetime.utcnow().isoformat()
                }))
            except Exception as e:
                logger.error(f"Error sending image response complete to session {session_id}: {e}")
    
    async def send_image_response(self, session_id: int, response: str, message_id: int, image_path: str):
        """Отправка ответа на изображение."""
        if session_id in self.active_connections:
            try:
                await self.active_connections[session_id].send_text(json.dumps({
                    "type": "image_response",
                    "response": response,
                    "message_id": message_id,
                    "image_path": image_path,
                    "timestamp": datetime.utcnow().isoformat()
                }))
            except Exception as e:
                logger.error(f"Error sending image response to session {session_id}: {e}")
    
    async def send_error(self, session_id: int, error: str):
        if session_id in self.active_connections:
            try:
                await self.active_connections[session_id].send_text(json.dumps({
                    "type": "error",
                    "error": error,
                    "timestamp": datetime.utcnow().isoformat()
                }))
            except Exception as e:
                logger.error(f"Error sending error to session {session_id}: {e}")
    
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
        logger.warning(f"[CHAT_FORCE_DISCONNECT] Called for session {session_id}, reason: {reason}")
        
        if session_id in self.active_connections:
            logger.warning(f"[CHAT_FORCE_DISCONNECT] Found active connection for session {session_id}")
            websocket = self.active_connections[session_id]
            
            try:
                # Проверяем состояние WebSocket
                logger.warning(f"[CHAT_FORCE_DISCONNECT] WebSocket state before close: {websocket.client_state}")
                
                # Отправляем уведомление о принудительном отключении
                notification = SessionForcedEndNotification(reason=reason)
                await self.send_minutes_notification(session_id, notification.dict())
                logger.warning(f"[CHAT_FORCE_DISCONNECT] Sent notification to session {session_id}")
                
                # Прерываем любые активные операции Gemini
                try:
                    # Останавливаем активные Gemini операции для этой сессии
                    logger.warning(f"[CHAT_FORCE_DISCONNECT] Stopping Gemini operations for session {session_id}")
                except Exception as gemini_error:
                    logger.error(f"[CHAT_FORCE_DISCONNECT] Error stopping Gemini operations: {gemini_error}")
                
                # Устанавливаем флаг принудительного отключения
                self.force_disconnected[session_id] = True
                logger.warning(f"[CHAT_FORCE_DISCONNECT] Set force disconnect flag for session {session_id}")
                
                # Закрываем соединение принудительно
                if not websocket.client_state.name in ['DISCONNECTED', 'CLOSED']:
                    await websocket.close(code=1000, reason=reason)
                    logger.warning(f"[CHAT_FORCE_DISCONNECT] Closed WebSocket connection for session {session_id}")
                    
                    # Ждем немного для корректного закрытия
                    import asyncio
                    await asyncio.sleep(0.1)
                    
                    # Принудительно прерываем цикл получения данных
                    try:
                        # Это вызовет исключение в основном цикле WebSocket
                        await websocket.send_text('{"type":"force_disconnect","reason":"' + reason + '"}')
                    except:
                        pass  # Соединение уже закрыто
                else:
                    logger.warning(f"[CHAT_FORCE_DISCONNECT] WebSocket already closed for session {session_id}")
                
                # Проверяем состояние после закрытия
                logger.warning(f"[CHAT_FORCE_DISCONNECT] WebSocket state after close: {websocket.client_state}")
                
            except Exception as e:
                logger.error(f"[CHAT_FORCE_DISCONNECT] Error force disconnecting session {session_id}: {e}")
                import traceback
                logger.error(f"[CHAT_FORCE_DISCONNECT] Traceback: {traceback.format_exc()}")
            finally:
                # Always disconnect from our internal tracking
                self.disconnect(session_id)
                logger.warning(f"[CHAT_FORCE_DISCONNECT] Cleanup completed for session {session_id}")
        else:
            logger.warning(f"[CHAT_FORCE_DISCONNECT] No active connection found for session {session_id}")
            logger.warning(f"[CHAT_FORCE_DISCONNECT] Active connections: {list(self.active_connections.keys())}")

# Глобальный менеджер соединений
manager = WebSocketManager()

async def websocket_chat_endpoint(
    websocket: WebSocket, 
    session_id: int,
    token: str
):
    """WebSocket эндпоинт для чата с AI-ментором."""
    
    logger.info(f"=== WebSocket chat endpoint called: session_id={session_id}, token={token[:20]}... ===")
    logger.info(f"WebSocket client: {websocket.client}")
    
    # Получаем DB соединение
    db = next(get_db())
    
    try:
        # Проверяем эпфемерный WS токен (привязка к сессии/каналу); если не прошел — пробуем legacy токен
        try:
            user_id_from_token = verify_ws_token(token, session_id, "chat")
            user = db.query(User).filter(User.id == user_id_from_token).first()
        except ValueError as verr:
            logger.warning(f"WS token verify failed, trying legacy token for session {session_id}: {verr}")
            user = get_user_from_token(token, db)
        if not user:
            logger.warning(f"Token invalid: no user resolved for session {session_id}")
            await websocket.close(code=1008, reason="Invalid token")
            return
        
        logger.info(f"Token valid, user: {user.email} (ID: {user.id})")
        
        # Проверяем лимиты concurrent connections ПЕРЕД подключением
        allowed, reason = await connection_manager.check_concurrent_limits(user.id, "chat", session_id)
        if not allowed:
            logger.warning(f"Connection denied for user {user.id}, session {session_id}: {reason}")
            await websocket.close(code=WSCloseCode.CONNECTION_LIMIT_EXCEEDED, reason=f"Concurrent connection limit: {reason}")
            return
        
        # Проверяем минуты ПЕРЕД подключением
        if not await minutes_manager.can_start_session(user.id):
            current_minutes = await minutes_manager.check_user_minutes(user.id)
            logger.warning(f"User {user.id} has insufficient minutes ({current_minutes}) for session {session_id}")
            
            await websocket.accept()
            notification = InsufficientMinutesNotification(
                message=f"Insufficient minutes to start session. Current: {current_minutes}, required: 1",
                current_minutes=current_minutes,
                required_minutes=1
            )
            await manager.send_minutes_notification(session_id, notification.dict())
            await websocket.close(code=WSCloseCode.INSUFFICIENT_MINUTES, reason="Insufficient minutes")
            return
        
        # Проверяем сессию
        logger.info(f"Querying session {session_id} for user {user.id}")
        
        # Сначала проверяем основные параметры сессии
        session_basic = db.query(SessionModel).filter(
            SessionModel.id == session_id,
            SessionModel.user_guid == user.id
        ).first()
        
        if not session_basic:
            logger.error(f"Session {session_id} not found or doesn't belong to user {user.id}")
            await websocket.close(code=WSCloseCode.AUTH_SESSION_INVALID, reason="Session not found")
            return
        
        logger.info(f"Session {session_id} found: is_active={session_basic.is_active}, gemini_session_ready={session_basic.gemini_session_ready}, gemini_cache_id={session_basic.gemini_cache_id}")
        
        # Проверяем активность сессии
        if not session_basic.is_active:
            logger.error(f"Session {session_id} is not active")
            await websocket.close(code=1008, reason="Session is not active")
            return
        
        # Проверяем готовность Gemini
        if not session_basic.gemini_session_ready:
            logger.error(f"Session {session_id} Gemini is not ready")
            await websocket.close(code=1008, reason="Gemini session not ready")
            return
        
        # Проверяем наличие cache_id
        if not session_basic.gemini_cache_id:
            logger.error(f"Session {session_id} has no Gemini cache ID")
            await websocket.close(code=1008, reason="No Gemini cache ID")
            return
        
        session = session_basic
        
        if not session.gemini_cache_id:
            await websocket.close(code=1008, reason="No Gemini cache ID")
            return
        
        # Подключаемся
        await manager.connect(websocket, session_id)
        
        # Регистрируем соединение в connection manager
        connection_registered = await connection_manager.register_connection(user.id, "chat", session_id, websocket)
        if not connection_registered:
            logger.error(f"Failed to register connection for user {user.id}, session {session_id}")
            await websocket.close(code=WSCloseCode.CONNECTION_REGISTRATION_FAILED, reason="Connection registration failed")
            return
            
        # Запускаем heartbeat мониторинг
        await heartbeat_manager.start_monitoring(websocket, session_id, "chat")
        
        logger.info(f"User {user.email} connected to session {session_id} with security monitoring")
        
        # Начинаем отслеживание минут для сессии (chat)
        session_started = await minutes_manager.start_session(
            user.id, 
            session_id,
            connection_type="chat",
            disconnect_callback=lambda s_id, reason: manager.force_disconnect(s_id, reason)
        )
        if not session_started:
            logger.error(f"Failed to start minutes tracking for user {user.id}, session {session_id}")
            await manager.force_disconnect(session_id, "failed_to_start_tracking")
            return
        
        logger.info(f"Started minutes tracking for user {user.id}, session {session_id}")
        
        # Начинаем мониторинг активности сессии
        async def activity_websocket_callback(notification_json: str):
            """Callback для отправки уведомлений о неактивности через WebSocket"""
            try:
                if session_id in manager.active_connections:
                    await manager.active_connections[session_id].send_text(notification_json)
                    logger.info(f"Activity notification sent to chat session {session_id}")
            except Exception as e:
                logger.error(f"Error sending activity notification to chat session {session_id}: {e}")
        
        await activity_manager.register_session(session_id, activity_websocket_callback)
        logger.info(f"Started activity monitoring for chat session {session_id}")
        
        # Трекинг события начала интервью в Amplitude
        try:
            interview_started_event = InterviewStartedEvent(
                user_id=str(user.id),
                session_id=session_id,
                connection_type="chat",
                user_minutes=await minutes_manager.check_user_minutes(user.id)
            )
            await amplitude_service.track_event_schema(interview_started_event)
            logger.info(f"Interview started tracked in Amplitude for chat session {session_id}")
        except Exception as e:
            logger.error(f"Failed to track interview started in Amplitude: {str(e)}")
        
        while True:
            try:
                # Проверяем флаг принудительного отключения перед каждым циклом
                if manager.force_disconnected.get(session_id, False):
                    logger.warning(f"[CHAT_WS] Force disconnect flag detected for session {session_id}, breaking loop")
                    break
                
                # Проверяем, что сессия все еще активна в базе данных
                session_check = db.query(SessionModel).filter(
                    SessionModel.id == session_id,
                    SessionModel.is_active == True
                ).first()
                
                if not session_check:
                    logger.warning(f"[CHAT_WS] Session {session_id} is no longer active in database, breaking loop")
                    await manager.send_error(session_id, "Session has been closed")
                    break
                
                # Получаем сообщение от клиента
                data = await websocket.receive_text()
                
                # Еще раз проверяем флаг после получения данных
                if manager.force_disconnected.get(session_id, False):
                    logger.warning(f"[CHAT_WS] Force disconnect flag detected after receive for session {session_id}, breaking loop")
                    break
                
                # Валидация payload
                valid, message_data, error_reason = payload_validator.validate_json_message(data, session_id, "chat")
                if not valid:
                    logger.warning(f"Invalid message from session {session_id}: {error_reason}")
                    await manager.send_error(session_id, f"Invalid message format: {error_reason}")
                    
                    # Проверяем, нужно ли закрыть соединение из-за превышения лимита невалидных сообщений
                    if payload_validator.should_close_connection(session_id):
                        logger.error(f"Too many invalid messages from session {session_id}, closing connection")
                        await websocket.close(code=WSCloseCode.PAYLOAD_VALIDATION_FAILED, reason="Too many invalid messages")
                        break
                    continue
                
                message_type = message_data.get("type")
                
                if message_type == "chat":
                    # Rate limit per-session chat messages
                    allowed, reason, hard = ws_rate_limiter.check_chat_message(session_id)
                    if not allowed and hard:
                        await manager.send_error(session_id, "Rate limit exceeded for chat messages")
                        await manager.force_disconnect(session_id, "rate_limit_exceeded")
                        break
                    elif reason == "soft_limit_exceeded":
                        await manager.send_status(session_id, "warning", "Слишком часто отправляете сообщения, возможна задержка")
                    await handle_chat_message(
                        session_id=session_id,
                        message=message_data.get("message", ""),
                        session=session,
                        db=db
                    )
                elif message_type == "image":
                    await handle_image_message(
                        session_id=session_id,
                        image_data=message_data.get("image_data", ""),
                        message=message_data.get("message", ""),
                        filename=message_data.get("filename", "screenshot.png"),
                        session=session,
                        db=db
                    )
                elif message_type == "pong":
                    # Обрабатываем pong для heartbeat мониторинга
                    await heartbeat_manager.on_pong_received("chat", session_id)
                    logger.debug(f"Pong received from chat session {session_id}")
                else:
                    await manager.send_error(session_id, f"Unknown message type: {message_type}")
                    
            except WebSocketDisconnect:
                break
            except json.JSONDecodeError:
                await manager.send_error(session_id, "Invalid JSON format")
            except Exception as e:
                logger.error(f"Error in websocket chat: {e}")
                await manager.send_error(session_id, f"Server error: {str(e)}")
                
    except Exception as e:
        logger.error(f"WebSocket connection error: {e}")
        await websocket.close(code=1011, reason="Server error")
    finally:
        # Трекинг отключения WebSocket в Amplitude
        if 'user' in locals() and 'session_id' in locals():
            try:
                websocket_disconnect_event = WebSocketDisconnectEvent(
                    user_id=str(user.id),
                    session_id=session_id,
                    connection_type="chat",
                    error_type="websocket_disconnect",
                    error_message="Chat WebSocket disconnected"
                )
                await amplitude_service.track_event_schema(websocket_disconnect_event)
                logger.info(f"Chat WebSocket disconnect tracked in Amplitude for session {session_id}")
            except Exception as e:
                logger.error(f"Failed to track WebSocket disconnect in Amplitude: {str(e)}")
        
        # Завершаем отслеживание минут для сессии (chat)
        if 'user' in locals() and 'session_id' in locals():
            await minutes_manager.end_session(user.id, session_id, connection_type="chat")
            await activity_manager.unregister_session(session_id)
            logger.info(f"Ended minutes tracking and activity monitoring for user {user.id}, chat session {session_id}")
        
        # Очищаем новые security компоненты
        if 'session_id' in locals():
            await heartbeat_manager.stop_monitoring("chat", session_id)
            await connection_manager.unregister_connection("chat", session_id) 
            payload_validator.cleanup_session(session_id)
            logger.info(f"Security components cleaned up for chat session {session_id}")
        
        manager.disconnect(session_id)
        db.close()

async def handle_chat_message(session_id: int, message: str, session: SessionModel, db: Session):
    """Обработка сообщения чата с streaming."""
    
    try:
        # Статус: начали обработку
        await manager.send_status(session_id, "processing", "🤖 Обрабатываем ваш вопрос...")
        
        # Сохраняем пользовательское сообщение
        user_message = SessionMessage(
            session_id=session_id,
            message_type="user",
            content=message
        )
        db.add(user_message)
        db.commit()
        db.refresh(user_message)
        
        logger.info(f"Saved user message {user_message.id} for session {session_id}")
        
        # Обновляем активность сессии при получении сообщения от пользователя
        await activity_manager.update_activity(session_id)
        
        # Трекинг пользовательского сообщения в Amplitude
        try:
            user_interaction_event = AIInteractionEvent(
                user_guid=str(session.user_guid),
                session_id=session_id,
                interaction_type="question",
                message_length=len(message)
            )
            await amplitude_service.track_event_schema(user_interaction_event)
            logger.info(f"User AI interaction tracked in Amplitude for session {session_id}")
        except Exception as e:
            logger.error(f"Failed to track user AI interaction in Amplitude: {str(e)}")
        
        # Получаем историю диалога
        await manager.send_status(session_id, "loading_history", "📚 Загружаем контекст...")
        
        previous_messages = db.query(SessionMessage).filter(
            SessionMessage.session_id == session_id,
            SessionMessage.id != user_message.id  # Исключаем только что добавленное
        ).order_by(SessionMessage.created_at.asc()).all()
        
        logger.info(f"Loaded {len(previous_messages)} previous messages for session {session_id}")
        
        # Статус: отправляем в AI
        await manager.send_status(session_id, "generating", "✨ AI формирует персонализированный ответ...")
        
        # НОВОЕ: Streaming обработка
        temp_message_id = str(uuid.uuid4())
        full_response = ""
        start_time = time.time()
        
        try:
            # Используем streaming метод
            async for chunk in manager.gemini_service.send_message_with_context_stream(
                cache_id=session.gemini_cache_id,
                messages=previous_messages,
                new_message=message
            ):
                # Отправляем каждый chunk клиенту немедленно
                await manager.send_response_chunk(session_id, chunk, temp_message_id)
                full_response += chunk
            
            # Вычисляем общее время ответа
            total_time_ms = int((time.time() - start_time) * 1000)
            
            # Сохраняем полный ответ AI в БД
            ai_message = SessionMessage(
                session_id=session_id,
                message_type="assistant",
                content=full_response,
                response_time_ms=total_time_ms
            )
            db.add(ai_message)
            db.commit()
            db.refresh(ai_message)
            
            logger.info(f"Saved streaming AI response {ai_message.id} for session {session_id}, {total_time_ms}ms")
            
            # Уведомляем клиента о завершении streaming
            await manager.send_response_complete(session_id, ai_message.id, temp_message_id)
            
            # Трекинг ответа AI в Amplitude
            try:
                ai_response_event = AIInteractionEvent(
                    user_guid=str(session.user_guid),
                    session_id=session_id,
                    interaction_type="response",
                    message_length=len(full_response),
                    response_time_seconds=total_time_ms / 1000
                )
                await amplitude_service.track_event_schema(ai_response_event)
                logger.info(f"AI response interaction tracked in Amplitude for session {session_id}")
            except Exception as e:
                logger.error(f"Failed to track AI response interaction in Amplitude: {str(e)}")
            
            # Обновляем активность сессии после отправки сообщения в Gemini
            await activity_manager.update_activity(session_id)
            
        except Exception as streaming_error:
            logger.error(f"Streaming error: {streaming_error}")
            # Fallback к обычному методу при ошибке streaming
            logger.info(f"Falling back to non-streaming method for session {session_id}")
            
            ai_response = manager.gemini_service.send_message_with_context(
                cache_id=session.gemini_cache_id,
                messages=previous_messages,
                new_message=message
            )
            
            if ai_response["success"]:
                # Сохраняем ответ AI с временем ответа
                ai_message = SessionMessage(
                    session_id=session_id,
                    message_type="assistant",
                    content=ai_response["response"],
                    response_time_ms=ai_response.get("response_time_ms")
                )
                db.add(ai_message)
                db.commit()
                db.refresh(ai_message)
                
                logger.info(f"Saved fallback AI response {ai_message.id} for session {session_id}")
                
                # Отправляем ответ клиенту (обычным способом)
                await manager.send_response(session_id, ai_response["response"], ai_message.id)
            else:
                await manager.send_error(session_id, f"AI error: {ai_response.get('error', 'Unknown error')}")
            
    except Exception as e:
        logger.error(f"Error handling chat message: {e}")
        await manager.send_error(session_id, f"Ошибка обработки сообщения: {str(e)}")

async def handle_image_message(
    session_id: int, 
    image_data: str, 
    message: str, 
    filename: str,
    session: SessionModel, 
    db: Session
):
    """Обработка сообщения с изображением."""
    
    try:
        # Статус: начали обработку изображения
        await manager.send_status(session_id, "processing", "🖼️ Обрабатываем изображение...")
        
        # Валидация и сохранение изображения
        try:
            # Валидация изображения
            validation_result = manager.gemini_service.validate_screenshot_data(image_data)
            if not validation_result["valid"]:
                await manager.send_error(session_id, f"Ошибка валидации изображения: {validation_result['error']}")
                return
            
            # Сохранение изображения
            save_result = manager.gemini_service.save_screenshot(
                user_guid=session.user_guid,
                session_id=session_id,
                image_data=image_data,
                filename=filename
            )
            
            if not save_result["success"]:
                await manager.send_error(session_id, f"Ошибка сохранения изображения: {save_result['error']}")
                return
            
            logger.info(f"Saved screenshot to {save_result['file_path']} for session {session_id}")
            
        except Exception as e:
            logger.error(f"Error processing image: {e}")
            await manager.send_error(session_id, f"Ошибка обработки изображения: {str(e)}")
            return
        
        # Сохраняем пользовательское сообщение с изображением
        user_message = SessionMessage(
            session_id=session_id,
            message_type="user_image",
            content=message or "Прикрепленное изображение",
            file_path=save_result["file_path"],
            file_type="screenshot",
            file_size=save_result["file_size"],
            mime_type="image/png",
            original_filename=filename,
            image_width=save_result.get("width"),
            image_height=save_result.get("height")
        )
        db.add(user_message)
        db.commit()
        db.refresh(user_message)
        
        logger.info(f"Saved user image message {user_message.id} for session {session_id}")
        
        # Получаем историю диалога
        await manager.send_status(session_id, "loading_history", "📚 Загружаем контекст...")
        
        previous_messages = db.query(SessionMessage).filter(
            SessionMessage.session_id == session_id,
            SessionMessage.id != user_message.id  # Исключаем только что добавленное
        ).order_by(SessionMessage.created_at.asc()).all()
        
        logger.info(f"Loaded {len(previous_messages)} previous messages for session {session_id}")
        
        # Статус: отправляем в AI
        await manager.send_status(session_id, "generating", "✨ AI анализирует изображение...")
        
        # НОВОЕ: Streaming обработка изображения
        temp_message_id = str(uuid.uuid4())
        full_response = ""
        start_time = time.time()
        
        try:
            # Используем streaming метод для изображений
            async for chunk in manager.gemini_service.send_image_with_context_stream(
                cache_id=session.gemini_cache_id,
                messages=previous_messages,
                image_path=save_result["file_path"],
                user_message=message or "Что ты видишь на этом изображении?"
            ):
                # Отправляем каждый chunk клиенту немедленно
                await manager.send_image_response_chunk(session_id, chunk, temp_message_id, save_result["file_path"])
                full_response += chunk
            
            # Вычисляем общее время ответа
            total_time_ms = int((time.time() - start_time) * 1000)
            
            # Сохраняем полный ответ AI в БД
            ai_message = SessionMessage(
                session_id=session_id,
                message_type="assistant",
                content=full_response,
                response_time_ms=total_time_ms
            )
            db.add(ai_message)
            db.commit()
            db.refresh(ai_message)
            
            logger.info(f"Saved streaming AI image response {ai_message.id} for session {session_id}, {total_time_ms}ms")
            
            # Уведомляем клиента о завершении streaming
            await manager.send_image_response_complete(session_id, ai_message.id, temp_message_id, save_result["file_path"])
            
        except Exception as streaming_error:
            logger.error(f"Image streaming error: {streaming_error}")
            # Fallback к обычному методу при ошибке streaming
            logger.info(f"Falling back to non-streaming image method for session {session_id}")
            
            ai_response = manager.gemini_service.send_image_with_context(
                cache_id=session.gemini_cache_id,
                messages=previous_messages,
                image_path=save_result["file_path"],
                user_message=message or "Что ты видишь на этом изображении?"
            )
            
            if ai_response["success"]:
                # Сохраняем ответ AI с временем ответа
                ai_message = SessionMessage(
                    session_id=session_id,
                    message_type="assistant",
                    content=ai_response["response"],
                    response_time_ms=ai_response.get("response_time_ms")
                )
                db.add(ai_message)
                db.commit()
                db.refresh(ai_message)
                
                logger.info(f"Saved fallback AI image response {ai_message.id} for session {session_id}")
                
                # Отправляем ответ клиенту (обычным способом)
                await manager.send_image_response(session_id, ai_response["response"], ai_message.id, save_result["file_path"])
            else:
                await manager.send_error(session_id, f"AI error: {ai_response.get('error', 'Unknown error')}")
            
    except Exception as e:
        logger.error(f"Error handling image message: {e}")
        await manager.send_error(session_id, f"Ошибка обработки изображения: {str(e)}")
