"""
Redis клиент для работы с кэшированием и сессиями.
Используется для CSRF токенов, WebSocket токенов и других временных данных.
"""
import redis
from typing import Optional, Dict, Any
import json
import asyncio
from contextlib import asynccontextmanager
from app.config import get_redis_config
from app.logging_config import logger


class RedisClient:
    """
    Обертка для Redis клиента с типизацией и удобными методами.
    Поддерживает синхронные и асинхронные операции.
    """
    
    def __init__(self):
        self._client: Optional[redis.Redis] = None
        self._async_client = None
        self.config = get_redis_config()
        
    def _get_client(self) -> redis.Redis:
        """Получение синхронного Redis клиента"""
        if self._client is None:
            if not self.config.url:
                raise ValueError("REDIS_URL не настроен")
            
            try:
                self._client = redis.from_url(
                    self.config.url,
                    decode_responses=True,
                    socket_connect_timeout=5,
                    socket_timeout=5,
                    retry_on_timeout=True,
                    health_check_interval=30
                )
                
                # Проверяем подключение
                self._client.ping()
                logger.info("Redis подключение установлено")
                
            except Exception as e:
                logger.error(f"Ошибка подключения к Redis: {e}")
                raise
                
        return self._client
    
    def ping(self) -> bool:
        """Проверка соединения с Redis"""
        try:
            return self._get_client().ping()
        except Exception as e:
            logger.error(f"Redis ping ошибка: {e}")
            return False
    
    # Методы для работы со строками
    def set(self, key: str, value: str, ex: Optional[int] = None) -> bool:
        """
        Установка значения с опциональным TTL
        
        Args:
            key: Ключ
            value: Значение
            ex: Время жизни в секундах
        """
        try:
            return self._get_client().set(key, value, ex=ex)
        except Exception as e:
            logger.error(f"Redis SET ошибка для ключа {key}: {e}")
            return False
    
    def get(self, key: str) -> Optional[str]:
        """Получение значения по ключу"""
        try:
            return self._get_client().get(key)
        except Exception as e:
            logger.error(f"Redis GET ошибка для ключа {key}: {e}")
            return None
    
    def delete(self, key: str) -> bool:
        """Удаление ключа"""
        try:
            return bool(self._get_client().delete(key))
        except Exception as e:
            logger.error(f"Redis DELETE ошибка для ключа {key}: {e}")
            return False
    
    def exists(self, key: str) -> bool:
        """Проверка существования ключа"""
        try:
            return bool(self._get_client().exists(key))
        except Exception as e:
            logger.error(f"Redis EXISTS ошибка для ключа {key}: {e}")
            return False
    
    def ttl(self, key: str) -> int:
        """Получение времени жизни ключа в секундах"""
        try:
            return self._get_client().ttl(key)
        except Exception as e:
            logger.error(f"Redis TTL ошибка для ключа {key}: {e}")
            return -1
    
    # Методы для работы с JSON объектами
    def set_json(self, key: str, value: Dict[str, Any], ex: Optional[int] = None) -> bool:
        """
        Сохранение JSON объекта
        
        Args:
            key: Ключ
            value: Словарь для сериализации в JSON
            ex: Время жизни в секундах
        """
        try:
            json_str = json.dumps(value, ensure_ascii=False)
            return self.set(key, json_str, ex=ex)
        except Exception as e:
            logger.error(f"Redis SET_JSON ошибка для ключа {key}: {e}")
            return False
    
    def get_json(self, key: str) -> Optional[Dict[str, Any]]:
        """Получение и десериализация JSON объекта"""
        try:
            json_str = self.get(key)
            if json_str is None:
                return None
            return json.loads(json_str)
        except Exception as e:
            logger.error(f"Redis GET_JSON ошибка для ключа {key}: {e}")
            return None
    
    # Методы для работы со счетчиками
    def incr(self, key: str, amount: int = 1) -> Optional[int]:
        """Увеличение счетчика"""
        try:
            return self._get_client().incr(key, amount)
        except Exception as e:
            logger.error(f"Redis INCR ошибка для ключа {key}: {e}")
            return None
    
    def expire(self, key: str, time: int) -> bool:
        """Установка времени жизни для ключа"""
        try:
            return self._get_client().expire(key, time)
        except Exception as e:
            logger.error(f"Redis EXPIRE ошибка для ключа {key}: {e}")
            return False
    
    # Пакетные операции
    def pipeline(self):
        """Создание pipeline для пакетных операций"""
        return self._get_client().pipeline()
    
    def mget(self, keys: list) -> list:
        """Получение нескольких значений по ключам"""
        try:
            return self._get_client().mget(keys)
        except Exception as e:
            logger.error(f"Redis MGET ошибка: {e}")
            return []
    
    def mset(self, mapping: Dict[str, str]) -> bool:
        """Установка нескольких ключ-значение пар"""
        try:
            return self._get_client().mset(mapping)
        except Exception as e:
            logger.error(f"Redis MSET ошибка: {e}")
            return False
    
    # Поиск по паттерну (осторожно в продакшене!)
    def keys(self, pattern: str) -> list:
        """Поиск ключей по паттерну (не рекомендуется для больших БД)"""
        try:
            return self._get_client().keys(pattern)
        except Exception as e:
            logger.error(f"Redis KEYS ошибка для паттерна {pattern}: {e}")
            return []
    
    def scan_iter(self, match: str = None, count: int = 100):
        """Итеративный поиск ключей (предпочтительнее keys())"""
        try:
            return self._get_client().scan_iter(match=match, count=count)
        except Exception as e:
            logger.error(f"Redis SCAN_ITER ошибка для паттерна {match}: {e}")
            return iter([])
    
    def cleanup_expired_keys(self, pattern: str) -> int:
        """
        Очистка ключей по паттерну (только те, что истекли или не имеют TTL)
        Возвращает количество удаленных ключей
        """
        deleted_count = 0
        try:
            for key in self.scan_iter(match=pattern):
                ttl_value = self.ttl(key)
                # Удаляем ключи без TTL или с истекшим сроком
                if ttl_value == -1 or ttl_value == -2:
                    if self.delete(key):
                        deleted_count += 1
            
            logger.info(f"Очищено {deleted_count} истекших ключей по паттерну {pattern}")
            return deleted_count
            
        except Exception as e:
            logger.error(f"Ошибка очистки ключей: {e}")
            return 0
    
    def close(self):
        """Закрытие соединения"""
        if self._client:
            try:
                self._client.close()
                logger.info("Redis соединение закрыто")
            except Exception as e:
                logger.error(f"Ошибка закрытия Redis соединения: {e}")
            finally:
                self._client = None


# Глобальный экземпляр Redis клиента
redis_client = RedisClient()


def get_redis() -> RedisClient:
    """Получение глобального экземпляра Redis клиента"""
    return redis_client


@asynccontextmanager
async def redis_connection():
    """Контекстный менеджер для безопасной работы с Redis"""
    client = get_redis()
    try:
        yield client
    except Exception as e:
        logger.error(f"Ошибка в redis_connection: {e}")
        raise
    # Не закрываем соединение, так как используем глобальный экземпляр


def health_check() -> Dict[str, Any]:
    """Проверка состояния Redis для health check endpoint"""
    client = get_redis()
    
    try:
        start_time = asyncio.get_event_loop().time()
        is_connected = client.ping()
        response_time = (asyncio.get_event_loop().time() - start_time) * 1000
        
        return {
            "status": "healthy" if is_connected else "unhealthy",
            "connected": is_connected,
            "response_time_ms": round(response_time, 2)
        }
    except Exception as e:
        return {
            "status": "unhealthy",
            "connected": False,
            "error": str(e)
        }


# Специализированные методы для разных типов данных
class CSRFTokenStore:
    """Специализированное хранилище для CSRF токенов"""
    
    def __init__(self, redis_client: RedisClient):
        self.redis = redis_client
    
    def get_user_token_key(self, user_guid: str) -> str:
        """Получение ключа для пользовательского CSRF токена"""
        return f"csrf:{user_guid}"
    
    def get_anonymous_token_key(self, session_id: str) -> str:
        """Получение ключа для анонимного CSRF токена"""
        return f"csrf:anon:{session_id}"
    
    def save_user_token(self, user_guid: str, token_data: Dict[str, Any], ttl: int) -> bool:
        """Сохранение пользовательского CSRF токена"""
        key = self.get_user_token_key(user_guid)
        return self.redis.set_json(key, token_data, ex=ttl)
    
    def save_anonymous_token(self, session_id: str, token_data: Dict[str, Any], ttl: int) -> bool:
        """Сохранение анонимного CSRF токена"""
        key = self.get_anonymous_token_key(session_id)
        return self.redis.set_json(key, token_data, ex=ttl)
    
    def get_user_token(self, user_guid: str) -> Optional[Dict[str, Any]]:
        """Получение пользовательского CSRF токена"""
        key = self.get_user_token_key(user_guid)
        return self.redis.get_json(key)
    
    def get_anonymous_token(self, session_id: str) -> Optional[Dict[str, Any]]:
        """Получение анонимного CSRF токена"""
        key = self.get_anonymous_token_key(session_id)
        return self.redis.get_json(key)
    
    def delete_user_token(self, user_guid: str) -> bool:
        """Удаление пользовательского CSRF токена"""
        key = self.get_user_token_key(user_guid)
        return self.redis.delete(key)
    
    def delete_anonymous_token(self, session_id: str) -> bool:
        """Удаление анонимного CSRF токена"""
        key = self.get_anonymous_token_key(session_id)
        return self.redis.delete(key)


def get_csrf_store() -> CSRFTokenStore:
    """Получение хранилища CSRF токенов"""
    return CSRFTokenStore(get_redis())