import asyncio
import time
from typing import Dict, Set, Optional, Tuple
from dataclasses import dataclass
import logging
from .redis_client import get_redis

logger = logging.getLogger(__name__)


@dataclass
class ConnectionInfo:
    user_id: int
    session_id: int
    channel: str
    connected_at: float
    websocket: Optional[object] = None


class ConnectionManager:
    """Управление WebSocket подключениями с ограничениями и Redis tracking"""
    
    def __init__(self):
        # In-memory tracking for immediate checks
        self._active_connections: Dict[str, ConnectionInfo] = {}
        # Channel -> Set of connection keys
        self._connections_by_channel: Dict[str, Set[str]] = {
            "chat": set(),
            "transcription": set(), 
            "candidate-transcription": set()
        }
        # User -> Set of connection keys  
        self._connections_by_user: Dict[int, Set[str]] = {}
        
    def _get_connection_key(self, channel: str, session_id: int) -> str:
        """Генерирует уникальный ключ для подключения"""
        return f"{channel}:{session_id}"
        
    def _get_redis_key(self, channel: str, session_id: int) -> str:
        """Генерирует Redis ключ согласно ТЗ: ws:<channel>:<sid>"""
        return f"ws:{channel}:{session_id}"
        
    async def check_concurrent_limits(self, user_id: int, channel: str, session_id: int) -> Tuple[bool, Optional[str]]:
        """
        Проверяет лимиты параллельных подключений согласно ТЗ:
        - Максимум 1 transcription + 1 candidate per user
        - Одно подключение per session_id (закрыть старое при новом)
        
        Returns (allowed: bool, reason: Optional[str])
        """
        connection_key = self._get_connection_key(channel, session_id)
        
        # Проверка 1: Одно подключение per session_id
        if connection_key in self._active_connections:
            existing_conn = self._active_connections[connection_key]
            logger.warning(f"Existing connection found for {channel}:{session_id}, will force disconnect old one")
            await self._force_disconnect_old_connection(existing_conn)
            
        # Проверка 2: Concurrent audio streams per user limit
        if channel in ["transcription", "candidate-transcription"]:
            user_audio_connections = [
                conn for conn in self._active_connections.values() 
                if conn.user_id == user_id and conn.channel in ["transcription", "candidate-transcription"]
            ]
            
            # Считаем активные audio streams
            active_transcription = any(conn.channel == "transcription" for conn in user_audio_connections)
            active_candidate = any(conn.channel == "candidate-transcription" for conn in user_audio_connections)
            
            if channel == "transcription" and active_transcription:
                return False, "transcription_already_active"
            if channel == "candidate-transcription" and active_candidate:
                return False, "candidate_transcription_already_active"
                
            # Максимум 2 audio streams total (1 transcription + 1 candidate)
            if len(user_audio_connections) >= 2:
                return False, "max_audio_streams_exceeded"
                
        return True, None
        
    async def register_connection(self, user_id: int, channel: str, session_id: int, websocket=None) -> bool:
        """
        Регистрирует новое подключение в памяти и Redis
        Returns True если успешно зарегистрировано
        """
        try:
            connection_key = self._get_connection_key(channel, session_id)
            redis_key = self._get_redis_key(channel, session_id)
            
            # Создаем информацию о подключении
            conn_info = ConnectionInfo(
                user_id=user_id,
                session_id=session_id,
                channel=channel,
                connected_at=time.time(),
                websocket=websocket
            )
            
            # Регистрируем в памяти
            self._active_connections[connection_key] = conn_info
            self._connections_by_channel[channel].add(connection_key)
            
            if user_id not in self._connections_by_user:
                self._connections_by_user[user_id] = set()
            self._connections_by_user[user_id].add(connection_key)
            
            # Регистрируем в Redis с TTL
            redis_client = get_redis()
            if redis_client:
                try:
                    connection_data = {
                        "user_id": user_id,
                        "connected_at": int(conn_info.connected_at),
                        "heartbeat_at": int(time.time())
                    }
                    # TTL = 180 секунд (больше чем heartbeat интервал)
                    redis_client.hset(redis_key, mapping=connection_data)
                    redis_client.expire(redis_key, 180)
                    logger.info(f"Connection registered in Redis: {redis_key}")
                except Exception as redis_error:
                    logger.warning(f"Failed to register connection in Redis: {redis_error}")
                    
            logger.info(f"Connection registered: user={user_id}, {channel}:{session_id}")
            return True
            
        except Exception as e:
            logger.error(f"Failed to register connection: {e}")
            return False
            
    async def unregister_connection(self, channel: str, session_id: int) -> bool:
        """Удаляет подключение из памяти и Redis"""
        try:
            connection_key = self._get_connection_key(channel, session_id)
            redis_key = self._get_redis_key(channel, session_id)
            
            # Удаляем из памяти
            if connection_key in self._active_connections:
                conn_info = self._active_connections[connection_key]
                user_id = conn_info.user_id
                
                del self._active_connections[connection_key]
                self._connections_by_channel[channel].discard(connection_key)
                
                if user_id in self._connections_by_user:
                    self._connections_by_user[user_id].discard(connection_key)
                    if not self._connections_by_user[user_id]:
                        del self._connections_by_user[user_id]
                        
                logger.info(f"Connection unregistered: user={user_id}, {channel}:{session_id}")
            
            # Удаляем из Redis
            redis_client = get_redis()
            if redis_client:
                try:
                    redis_client.delete(redis_key)
                    logger.info(f"Connection removed from Redis: {redis_key}")
                except Exception as redis_error:
                    logger.warning(f"Failed to remove connection from Redis: {redis_error}")
                    
            return True
            
        except Exception as e:
            logger.error(f"Failed to unregister connection: {e}")
            return False
            
    async def update_heartbeat(self, channel: str, session_id: int) -> bool:
        """Обновляет heartbeat timestamp в Redis"""
        try:
            redis_key = self._get_redis_key(channel, session_id)
            redis_client = get_redis()
            
            if redis_client:
                redis_client.hset(redis_key, "heartbeat_at", int(time.time()))
                return True
                
            return False
            
        except Exception as e:
            logger.error(f"Failed to update heartbeat: {e}")
            return False
            
    async def _force_disconnect_old_connection(self, conn_info: ConnectionInfo):
        """Принудительно закрывает старое подключение"""
        try:
            logger.info(f"Forcing disconnect of old connection: {conn_info.channel}:{conn_info.session_id}")
            
            # ВАЖНО: Сначала удаляем из tracking, потом закрываем WebSocket
            # Это предотвращает race condition при быстром переподключении
            await self.unregister_connection(conn_info.channel, conn_info.session_id)
            
            if conn_info.websocket:
                # Закрываем WebSocket с кодом 1008 (policy violation)
                await conn_info.websocket.close(code=1008, reason="New connection established")
                logger.info(f"Closed old WebSocket connection: {conn_info.channel}:{conn_info.session_id}")
        except Exception as e:
            logger.error(f"Failed to force disconnect old connection: {e}")
            
    def get_connection_info(self, channel: str, session_id: int) -> Optional[ConnectionInfo]:
        """Получает информацию о подключении"""
        connection_key = self._get_connection_key(channel, session_id)
        return self._active_connections.get(connection_key)
        
    def get_user_connections(self, user_id: int) -> Dict[str, ConnectionInfo]:
        """Получает все подключения пользователя"""
        user_connections = {}
        if user_id in self._connections_by_user:
            for connection_key in self._connections_by_user[user_id]:
                if connection_key in self._active_connections:
                    conn_info = self._active_connections[connection_key]
                    user_connections[connection_key] = conn_info
        return user_connections
        
    def get_stats(self) -> Dict[str, int]:
        """Получает статистику подключений"""
        return {
            "total_connections": len(self._active_connections),
            "chat_connections": len(self._connections_by_channel["chat"]),
            "transcription_connections": len(self._connections_by_channel["transcription"]),
            "candidate_transcription_connections": len(self._connections_by_channel["candidate-transcription"]),
            "unique_users": len(self._connections_by_user)
        }


# Глобальный экземпляр
connection_manager = ConnectionManager()
