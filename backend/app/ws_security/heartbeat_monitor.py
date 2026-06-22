import asyncio
import time
import json
import logging
from typing import Optional
from fastapi import WebSocket, WebSocketDisconnect

logger = logging.getLogger(__name__)


class HeartbeatMonitor:
    """
    Мониторинг Heartbeat для WebSocket соединений:
    - Ping каждые 30 секунд
    - Ожидание pong в течение 30 секунд (увеличено для стабильности)
    - Закрытие при отсутствии pong за 4 интервала (код 1001)
    
    Таймауты увеличены для предотвращения преждевременных отключений
    при временных задержках сети или загрузке клиента.
    Особенно важно для candidate-transcription (мобильные устройства, фоновые вкладки).
    """
    
    PING_INTERVAL = 30.0  # секунд
    PONG_TIMEOUT = 30.0   # секунд - увеличено с 10 до 20 до 30
    MAX_MISSED_PONGS = 4  # максимум пропущенных pong - увеличено с 2 до 3 до 4
    
    def __init__(self, websocket: WebSocket, session_id: int, channel: str):
        self.websocket = websocket
        self.session_id = session_id
        self.channel = channel
        self.is_running = False
        self.missed_pongs = 0
        self.last_pong = time.time()
        self._monitor_task: Optional[asyncio.Task] = None
        
    async def start(self):
        """Запускает мониторинг heartbeat"""
        if self.is_running:
            return
            
        self.is_running = True
        self.missed_pongs = 0
        self.last_pong = time.time()
        
        self._monitor_task = asyncio.create_task(self._heartbeat_loop())
        logger.info(f"Heartbeat monitor started for {self.channel}:{self.session_id}")
        
    async def stop(self):
        """Останавливает мониторинг heartbeat"""
        self.is_running = False
        
        if self._monitor_task and not self._monitor_task.done():
            self._monitor_task.cancel()
            try:
                await self._monitor_task
            except asyncio.CancelledError:
                pass
                
        logger.info(f"Heartbeat monitor stopped for {self.channel}:{self.session_id}")
        
    async def on_pong_received(self):
        """Вызывается при получении pong от клиента"""
        self.last_pong = time.time()
        self.missed_pongs = 0
        logger.debug(f"Pong received from {self.channel}:{self.session_id}")
        
    async def _heartbeat_loop(self):
        """Основной цикл heartbeat мониторинга"""
        try:
            while self.is_running:
                await asyncio.sleep(self.PING_INTERVAL)
                
                if not self.is_running:
                    break
                    
                # Отправляем ping
                try:
                    ping_message = {
                        "type": "ping",
                        "timestamp": time.time()
                    }
                    await self.websocket.send_text(json.dumps(ping_message))
                    logger.debug(f"Ping sent to {self.channel}:{self.session_id}")
                    
                except Exception as ping_error:
                    logger.error(f"Failed to send ping to {self.channel}:{self.session_id}: {ping_error}")
                    break
                    
                # Ждем pong в течение PONG_TIMEOUT
                pong_received = await self._wait_for_pong()
                
                if not pong_received:
                    self.missed_pongs += 1
                    logger.warning(f"Pong timeout from {self.channel}:{self.session_id}, missed: {self.missed_pongs}/{self.MAX_MISSED_PONGS}")
                    
                    if self.missed_pongs >= self.MAX_MISSED_PONGS:
                        logger.error(f"Max missed pongs reached for {self.channel}:{self.session_id}, closing connection")
                        await self._close_connection_on_timeout()
                        break
                        
        except asyncio.CancelledError:
            logger.debug(f"Heartbeat monitor cancelled for {self.channel}:{self.session_id}")
        except Exception as e:
            logger.error(f"Heartbeat monitor error for {self.channel}:{self.session_id}: {e}")
        finally:
            self.is_running = False
            
    async def _wait_for_pong(self) -> bool:
        """
        Ждет pong в течение PONG_TIMEOUT секунд
        Returns True если pong получен, False если timeout
        """
        pong_deadline = time.time() + self.PONG_TIMEOUT
        initial_pong_time = self.last_pong
        
        while time.time() < pong_deadline:
            # Проверяем, получен ли новый pong
            if self.last_pong > initial_pong_time:
                return True
                
            await asyncio.sleep(0.5)  # Проверяем каждые 500ms
            
        return False
        
    async def _close_connection_on_timeout(self):
        """Закрывает соединение при heartbeat timeout"""
        try:
            # Код 1001 = "Going away (heartbeat timeout)" согласно ТЗ
            await self.websocket.close(code=1001, reason="Heartbeat timeout")
            logger.info(f"Connection closed due to heartbeat timeout: {self.channel}:{self.session_id}")
        except Exception as close_error:
            logger.error(f"Failed to close connection on heartbeat timeout: {close_error}")


class HeartbeatManager:
    """Менеджер для управления heartbeat мониторами для всех активных соединений"""
    
    def __init__(self):
        self._monitors: dict[str, HeartbeatMonitor] = {}
        
    def _get_monitor_key(self, channel: str, session_id: int) -> str:
        """Генерирует ключ для мониторa"""
        return f"{channel}:{session_id}"
        
    async def start_monitoring(self, websocket: WebSocket, session_id: int, channel: str):
        """Запускает heartbeat мониторинг для соединения"""
        monitor_key = self._get_monitor_key(channel, session_id)
        
        # Останавливаем существующий монитор если есть
        if monitor_key in self._monitors:
            await self._monitors[monitor_key].stop()
            
        # Создаем и запускаем новый монитор
        monitor = HeartbeatMonitor(websocket, session_id, channel)
        self._monitors[monitor_key] = monitor
        await monitor.start()
        
        logger.info(f"Heartbeat monitoring started for {channel}:{session_id}")
        
    async def stop_monitoring(self, channel: str, session_id: int):
        """Останавливает heartbeat мониторинг для соединения"""
        monitor_key = self._get_monitor_key(channel, session_id)
        
        if monitor_key in self._monitors:
            monitor = self._monitors[monitor_key]
            await monitor.stop()
            del self._monitors[monitor_key]
            
            logger.info(f"Heartbeat monitoring stopped for {channel}:{session_id}")
            
    async def on_pong_received(self, channel: str, session_id: int):
        """Обрабатывает получение pong от клиента"""
        monitor_key = self._get_monitor_key(channel, session_id)
        
        if monitor_key in self._monitors:
            await self._monitors[monitor_key].on_pong_received()
            
    async def cleanup_all(self):
        """Останавливает все активные мониторы"""
        for monitor in list(self._monitors.values()):
            await monitor.stop()
        self._monitors.clear()
        logger.info("All heartbeat monitors cleaned up")
        
    def get_active_monitors_count(self) -> int:
        """Возвращает количество активных мониторов"""
        return len(self._monitors)


# Глобальный экземпляр
heartbeat_manager = HeartbeatManager()
