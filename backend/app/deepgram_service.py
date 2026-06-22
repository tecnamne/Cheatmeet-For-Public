import os
import json
import asyncio
import logging
from typing import Dict, Optional, Callable, Any
from dataclasses import dataclass
from datetime import datetime, timezone
import websockets
from urllib.parse import urlencode
import ssl

logger = logging.getLogger(__name__)

@dataclass
class DeepgramConfig:
    """Конфигурация для Deepgram"""
    language: str = 'multi'
    model: str = 'nova-3'
    smart_format: bool = True
    interim_results: bool = True
    punctuate: bool = True
    endpointing: str = '300'  # Уменьшено до 300ms для более быстрой реакции
    utterance_end_ms: int = 1500  # Увеличено до 1500ms для предотвращения обрезания длинных фраз
    vad_events: bool = True
    encoding: str = 'linear16'
    sample_rate: int = 16000
    channels: int = 1
    
    def to_query_params(self) -> str:
        """Преобразует конфигурацию в query параметры"""
        params = {
            'language': self.language,
            'model': self.model,
            'smart_format': str(self.smart_format).lower(),
            'interim_results': str(self.interim_results).lower(),
            'punctuate': str(self.punctuate).lower(),
            'endpointing': self.endpointing,
            'utterance_end_ms': str(self.utterance_end_ms),
            'vad_events': str(self.vad_events).lower(),
            'encoding': self.encoding,
            'sample_rate': str(self.sample_rate),
            'channels': str(self.channels)
        }
        return urlencode(params)

class DeepgramService:
    """Сервис для работы с Deepgram WebSocket API"""
    
    def __init__(
        self,
        api_key: str,
        session_id: int,
        on_transcription: Callable[[dict], None],
        on_error: Callable[[str], None],
        config: Optional[DeepgramConfig] = None
    ):
        self.api_key = api_key
        self.session_id = session_id
        self.on_transcription = on_transcription
        self.on_error = on_error
        self.config = config or DeepgramConfig()
        
        # WebSocket соединение
        self.websocket: Optional[websockets.WebSocketServerProtocol] = None
        self.is_connecting = False
        self.is_connected = False
        self.should_reconnect = True
        
        # Очередь для аудио-чанков
        self.audio_queue: asyncio.Queue = asyncio.Queue()
        self.audio_processor_task: Optional[asyncio.Task] = None
        self.message_processor_task: Optional[asyncio.Task] = None
        self.keepalive_task: Optional[asyncio.Task] = None
        
        # Отслеживание последней активности для мониторинга
        self.last_message_time = asyncio.get_event_loop().time()
        self.last_audio_time = asyncio.get_event_loop().time()
        
    def _is_websocket_open(self) -> bool:
        """Проверяет, открыто ли WebSocket соединение"""
        if not self.websocket:
            return False
        try:
            # Проверяем состояние соединения
            if hasattr(self.websocket, 'closed'):
                return not self.websocket.closed
            elif hasattr(self.websocket, 'open'):
                return self.websocket.open
            else:
                # Для совместимости с разными версиями websockets
                return True
        except Exception:
            return False
    
    async def connect(self) -> bool:
        """Подключается к Deepgram WebSocket"""
        if self.is_connecting or (self.websocket and self._is_websocket_open()):
            return True
        
        if not self.api_key or self.api_key.strip() == '':
            raise ValueError('Deepgram API ключ не установлен')
        
        # Проверяем, что это не плейсхолдер
        if self.api_key == 'your-deepgram-api-key-here':
            error_msg = 'DEEPGRAM_API_KEY содержит плейсхолдер. Установите настоящий API ключ Deepgram в .env файле'
            logger.error(error_msg)
            self.on_error(error_msg)
            return False
        
        self.is_connecting = True
        
        try:
            # Формируем URL с параметрами
            query_params = self.config.to_query_params()
            url = f"wss://api.deepgram.com/v1/listen?{query_params}"
            
            logger.info(f"Соединение с Deepgram для сессии {self.session_id}...")
            logger.info(f"URL: {url}")
            logger.info(f"Token: {self.api_key[:20]}...")
            
            # Создаем заголовки для авторизации
            headers = {
                'Authorization': f'Token {self.api_key}',
                'User-Agent': 'ChatGPT-Backend/1.0'
            }
            
            # Подключаемся к Deepgram с заголовками авторизации
            # Увеличенные таймауты для стабильности соединения
            self.websocket = await websockets.connect(
                url,
                additional_headers=headers,
                ping_interval=20,  # Отправка ping каждые 20 секунд
                ping_timeout=30,   # Ожидание pong 30 секунд (увеличено с 10)
                close_timeout=15,  # Таймаут закрытия 15 секунд (увеличено с 10)
                max_size=10 * 1024 * 1024  # Максимальный размер сообщения 10MB
            )
            
            self.is_connected = True
            logger.info(f"Успешно подключены к Deepgram для сессии {self.session_id}")
            
            # Сброс таймеров активности
            self.last_message_time = asyncio.get_event_loop().time()
            self.last_audio_time = asyncio.get_event_loop().time()
            
            # Отправляем статус готовности фронтенду
            ready_status = {
                'type': 'status',
                'status': 'ready',
                'message': 'Система готова к получению аудио',
                'timestamp': self._generate_iso_timestamp()
            }
            self.on_transcription(ready_status)
            
            # Запускаем обработчики
            self.audio_processor_task = asyncio.create_task(self._process_audio_queue())
            self.message_processor_task = asyncio.create_task(self._process_messages())
            self.keepalive_task = asyncio.create_task(self._send_keepalive())
            
            return True
            
        except Exception as e:
            logger.error(f"Ошибка подключения к Deepgram для сессии {self.session_id}: {e}")
            self.on_error(f"Ошибка подключения к Deepgram: {str(e)}")
            return False
        finally:
            self.is_connecting = False
    
    async def disconnect(self):
        """Отключается от Deepgram WebSocket"""
        logger.info(f"Отключение от Deepgram для сессии {self.session_id}...")
        
        self.should_reconnect = False
        self.is_connected = False
        
        # Останавливаем keepalive task
        if self.keepalive_task:
            self.keepalive_task.cancel()
            try:
                await self.keepalive_task
            except asyncio.CancelledError:
                pass
        
        # Останавливаем обработчики
        if self.audio_processor_task:
            self.audio_processor_task.cancel()
            try:
                await self.audio_processor_task
            except asyncio.CancelledError:
                pass
        
        if self.message_processor_task:
            self.message_processor_task.cancel()
            try:
                await self.message_processor_task
            except asyncio.CancelledError:
                pass
        
        # Отправляем CloseStream для graceful shutdown
        if self.websocket and self._is_websocket_open():
            try:
                close_message = json.dumps({"type": "CloseStream"})
                await self.websocket.send(close_message)
                logger.info(f"Отправлено CloseStream сообщение для сессии {self.session_id}")
                # Даем время на обработку
                await asyncio.sleep(0.5)
            except Exception as e:
                logger.warning(f"Ошибка при отправке CloseStream для сессии {self.session_id}: {e}")
        
        # Закрываем WebSocket
        if self.websocket:
            try:
                await self.websocket.close()
            except Exception as e:
                logger.warning(f"Ошибка при закрытии WebSocket для сессии {self.session_id}: {e}")
            finally:
                self.websocket = None
        
        logger.info(f"Отключение от Deepgram для сессии {self.session_id} завершено")
    
    async def send_audio(self, audio_data: bytes):
        """Отправляет аудио-данные в Deepgram"""
        if not self.is_connected:
            if not await self.connect():
                return
        
        try:
            # Обновляем время последней аудио активности
            self.last_audio_time = asyncio.get_event_loop().time()
            
            # Добавляем аудио в очередь
            await self.audio_queue.put(audio_data)
            
        except Exception as e:
            logger.error(f"Ошибка отправки аудио в Deepgram для сессии {self.session_id}: {e}")
            self.on_error(f"Ошибка отправки аудио: {str(e)}")
    
    async def _send_keepalive(self):
        """Отправляет KeepAlive сообщения в Deepgram каждые 5 секунд"""
        logger.info(f"Запуск KeepAlive для сессии {self.session_id}")
        
        while self.is_connected:
            try:
                await asyncio.sleep(5.0)  # Отправляем каждые 5 секунд
                
                if not self._is_websocket_open():
                    if self.should_reconnect:
                        await self._reconnect()
                    continue
                
                # Отправляем KeepAlive сообщение
                keepalive_message = json.dumps({"type": "KeepAlive"})
                await self.websocket.send(keepalive_message)
                logger.debug(f"KeepAlive отправлен для сессии {self.session_id}")
                
            except asyncio.CancelledError:
                logger.debug(f"KeepAlive отменен для сессии {self.session_id}")
                break
            except Exception as e:
                logger.warning(f"Ошибка отправки KeepAlive для сессии {self.session_id}: {e}")
                if self.should_reconnect:
                    await self._reconnect()
                else:
                    break
    
    async def _process_audio_queue(self):
        """Обрабатывает очередь аудио-чанков"""
        logger.info(f"Запуск обработчика аудио для сессии {self.session_id}")
        
        while self.is_connected:
            try:
                # Получаем аудио из очереди
                audio_data = await asyncio.wait_for(self.audio_queue.get(), timeout=1.0)
                
                if not self._is_websocket_open():
                    if not await self._reconnect():
                        break
                
                # Отправляем аудио в Deepgram
                await self.websocket.send(audio_data)
                
            except asyncio.TimeoutError:
                # Таймаут - проверяем соединение
                if not self._is_websocket_open() and self.should_reconnect:
                    await self._reconnect()
                continue
                
            except Exception as e:
                logger.error(f"Ошибка обработки аудио для сессии {self.session_id}: {e}")
                if self.should_reconnect:
                    await self._reconnect()
                else:
                    break
    
    async def _process_messages(self):
        """Обрабатывает сообщения от Deepgram"""
        logger.info(f"Запуск обработчика сообщений для сессии {self.session_id}")
        
        while self.is_connected:
            try:
                if not self._is_websocket_open():
                    if not await self._reconnect():
                        break
                
                # Получаем сообщение от Deepgram (увеличенный таймаут для стабильности)
                message = await asyncio.wait_for(self.websocket.recv(), timeout=10.0)
                
                # Обновляем время последнего сообщения
                self.last_message_time = asyncio.get_event_loop().time()
                
                # Парсим JSON
                try:
                    data = json.loads(message)
                    logger.debug(f"Received Deepgram message for session {self.session_id}: {data}")
                    
                    # Обрабатываем KeepAlive ответы от Deepgram
                    if data.get('type') == 'KeepAlive':
                        logger.debug(f"KeepAlive получен от Deepgram для сессии {self.session_id}")
                        continue
                    
                    # Преобразуем ответ Deepgram в стандартизированный формат
                    standardized_response = self._standardize_deepgram_response(data)
                    
                    if standardized_response:
                        logger.debug(f"Standardized response for session {self.session_id}: {standardized_response}")
                        # Передаем стандартизированные данные обработчику
                        self.on_transcription(standardized_response)
                    else:
                        logger.debug(f"No standardized response for session {self.session_id}, original data: {data}")
                    
                except json.JSONDecodeError as e:
                    logger.warning(f"Ошибка парсинга JSON от Deepgram для сессии {self.session_id}: {e}")
                    
            except asyncio.TimeoutError:
                # Таймаут - проверяем, не слишком ли давно получали сообщения
                current_time = asyncio.get_event_loop().time()
                time_since_last_message = current_time - self.last_message_time
                
                if time_since_last_message > 60:  # Более минуты без сообщений
                    logger.warning(f"Нет сообщений от Deepgram более {time_since_last_message:.1f} секунд для сессии {self.session_id}")
                    if self.should_reconnect:
                        await self._reconnect()
                continue
                
            except Exception as e:
                logger.error(f"Ошибка обработки сообщения от Deepgram для сессии {self.session_id}: {e}")
                if self.should_reconnect:
                    await self._reconnect()
                else:
                    break
    
    async def _reconnect(self) -> bool:
        """Переподключается к Deepgram"""
        if not self.should_reconnect:
            return False
        
        logger.warning(f"Переподключение к Deepgram для сессии {self.session_id}...")
        
        # Останавливаем существующие задачи перед переподключением
        if self.audio_processor_task and not self.audio_processor_task.done():
            self.audio_processor_task.cancel()
            try:
                await self.audio_processor_task
            except asyncio.CancelledError:
                pass
        
        if self.message_processor_task and not self.message_processor_task.done():
            self.message_processor_task.cancel()
            try:
                await self.message_processor_task
            except asyncio.CancelledError:
                pass
        
        if self.keepalive_task and not self.keepalive_task.done():
            self.keepalive_task.cancel()
            try:
                await self.keepalive_task
            except asyncio.CancelledError:
                pass
        
        # Закрываем старое соединение
        if self.websocket:
            try:
                await self.websocket.close()
            except Exception:
                pass
            finally:
                self.websocket = None
        
        self.is_connected = False
        self.is_connecting = False
        
        # Пытаемся переподключиться с экспоненциальной задержкой
        max_retries = 5
        base_delay = 1
        
        for attempt in range(max_retries):
            try:
                delay = base_delay * (2 ** attempt)  # Экспоненциальная задержка
                logger.info(f"Попытка переподключения {attempt + 1}/{max_retries} через {delay} секунд для сессии {self.session_id}")
                await asyncio.sleep(delay)
                
                if await self.connect():
                    logger.info(f"✅ Успешно переподключились к Deepgram для сессии {self.session_id}")
                    return True
                    
            except Exception as e:
                logger.warning(f"Попытка переподключения {attempt + 1}/{max_retries} неудачна для сессии {self.session_id}: {e}")
        
        logger.error(f"❌ Не удалось переподключиться к Deepgram для сессии {self.session_id} после {max_retries} попыток")
        self.on_error("Не удалось переподключиться к Deepgram после нескольких попыток")
        return False
    
    def _standardize_deepgram_response(self, deepgram_data: dict) -> Optional[dict]:
        """Преобразует ответ Deepgram в стандартизированный формат"""
        try:
            # Обрабатываем только сообщения с результатами транскрипции
            if deepgram_data.get('type') == 'Results':
                channel = deepgram_data.get('channel', {})
                alternatives = channel.get('alternatives', [])
                
                if alternatives:
                    alternative = alternatives[0]  # Берем первую альтернативу
                    transcript = alternative.get('transcript', '').strip()
                    
                    # Пропускаем пустые транскрипции
                    if not transcript:
                        return None
                    
                    # Определяем тип результата
                    is_final = deepgram_data.get('is_final', False)
                    
                    # Генерируем ID для результата
                    request_id = deepgram_data.get('metadata', {}).get('request_id', 'unknown')
                    result_id = f"{'final' if is_final else 'interim'}_{request_id}_{int(deepgram_data.get('start', 0) * 1000)}"
                    
                    # Формируем стандартизированный ответ в ожидаемом формате
                    standardized = {
                        'type': 'transcription',
                        'is_final': is_final,
                        'text': transcript,
                        'confidence': alternative.get('confidence', 0.0),
                        'timestamp': self._generate_iso_timestamp(),
                        'id': result_id
                    }
                    
                    return standardized
                    
            # Обрабатываем события начала/окончания речи как статус
            elif deepgram_data.get('type') in ['SpeechStarted', 'UtteranceEnd']:
                event_type = deepgram_data.get('type')
                status_message = {
                    'SpeechStarted': 'processing',
                    'UtteranceEnd': 'ready'
                }.get(event_type, 'ready')
                
                return {
                    'type': 'status',
                    'status': status_message,
                    'message': f"Речь {'началась' if event_type == 'SpeechStarted' else 'завершена'}",
                    'timestamp': self._generate_iso_timestamp()
                }
                
            return None
            
        except Exception as e:
            logger.warning(f"Ошибка стандартизации ответа Deepgram для сессии {self.session_id}: {e}")
            return None
    
    def _generate_iso_timestamp(self) -> str:
        """Генерирует ISO timestamp для текущего времени"""
        return datetime.now(timezone.utc).isoformat()


class DeepgramWebSocketManager:
    """Менеджер WebSocket соединений с Deepgram"""
    
    def __init__(self):
        self.active_connections: Dict[int, DeepgramService] = {}
    
    async def create_connection(
        self,
        session_id: int,
        on_transcription: Callable[[dict], None],
        on_error: Callable[[str], None]
    ) -> DeepgramService:
        """Создает новое соединение с Deepgram"""
        
        # Если соединение уже существует, закрываем его
        if session_id in self.active_connections:
            await self.remove_connection(session_id)
        
        # Получаем API ключ из типизированной конфигурации
        from app.config import get_external_services_config
        external_config = get_external_services_config()
        api_key = external_config.deepgram_api_key
        
        if not api_key:
            raise ValueError('DEEPGRAM_API_KEY не установлен в конфигурации')
        
        # Проверяем, что это не плейсхолдер
        if api_key == 'your-deepgram-api-key-here':
            raise ValueError('DEEPGRAM_API_KEY содержит плейсхолдер. Установите настоящий API ключ Deepgram в .env файле')
        
        logger.info(f"Используется Deepgram API ключ: {api_key[:20]}...")
        
        # Создаем конфигурацию согласно ТЗ
        config = DeepgramConfig(
            language='multi',              # Многоязычная поддержка
            model='nova-3',                # Модель транскрипции
            smart_format=True,             # Умное форматирование
            interim_results=True,          # Промежуточные результаты
            punctuate=True,                # Пунктуация
            endpointing='300',             # 300ms паузы для завершения (уменьшено для быстроты)
            utterance_end_ms=1500,         # 1500ms паузы для окончания высказывания (увеличено для длинных фраз)
            vad_events=True,               # События детекции голоса
            encoding='linear16',
            sample_rate=16000,
            channels=1
        )
        
        # Создаем сервис
        service = DeepgramService(
            api_key=api_key,
            session_id=session_id,
            on_transcription=on_transcription,
            on_error=on_error,
            config=config
        )
        
        # Сохраняем соединение
        self.active_connections[session_id] = service
        
        logger.info(f"Создано соединение с Deepgram для сессии {session_id}")
        return service
    
    async def remove_connection(self, session_id: int):
        """Удаляет соединение с Deepgram"""
        if session_id in self.active_connections:
            service = self.active_connections[session_id]
            await service.disconnect()
            del self.active_connections[session_id]
            logger.info(f"Удалено соединение с Deepgram для сессии {session_id}")
    
    async def get_connection(self, session_id: int) -> Optional[DeepgramService]:
        """Получает существующее соединение"""
        return self.active_connections.get(session_id)
    
    async def cleanup_all(self):
        """Закрывает все соединения"""
        logger.info("Закрытие всех соединений с Deepgram...")
        
        for session_id in list(self.active_connections.keys()):
            await self.remove_connection(session_id)
        
        logger.info("Все соединения с Deepgram закрыты")


# Глобальный менеджер соединений
deepgram_manager = DeepgramWebSocketManager()
