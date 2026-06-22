from functools import lru_cache
from app.config import get_redis_config


@lru_cache(maxsize=1)
def get_redis():
    redis_config = get_redis_config()
    url = redis_config.url
    if not url:
        return None
    try:
        import redis
        client = redis.Redis.from_url(url, decode_responses=False, socket_timeout=0.2, socket_connect_timeout=0.2)
        # Lazy connect; return client as-is
        return client
    except Exception:
        return None


def redis_enabled() -> bool:
    return get_redis() is not None
