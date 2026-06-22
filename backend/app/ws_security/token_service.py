import time
import uuid
from typing import Optional
from jose import jwt, JWTError
from app.ws_security.redis_client import get_redis
from app.config import get_websocket_config


# Получаем типизированную конфигурацию WebSocket
ws_config = get_websocket_config()
WS_TOKEN_TTL_SECONDS = ws_config.token_ttl_seconds
ALGORITHM = ws_config.algorithm
SECRET_KEY = ws_config.secret_key


def issue_ws_token(user_id: str, session_id: int, channel: str) -> str:
    now = int(time.time())
    exp = now + WS_TOKEN_TTL_SECONDS
    jti = str(uuid.uuid4())
    payload = {
        "sub": str(user_id),
        "sid": session_id,
        "ch": channel,
        "jti": jti,
        "iat": now,
        "exp": exp,
    }
    token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

    # Store jti in Redis for one-time use if available
    r = get_redis()
    if r is not None:
        try:
            r.setex(f"ws:token:{jti}", WS_TOKEN_TTL_SECONDS, b"1")
        except Exception:
            pass
    return token


def consume_jti(jti: str) -> bool:
    """Returns True if JTI is valid (and marks it used) when Redis is available.
    If Redis is not available, fall back to time-based validation only (return True).
    """
    r = get_redis()
    if r is None:
        return True
    try:
        pipe = r.pipeline()
        key = f"ws:token:{jti}"
        pipe.get(key)
        pipe.delete(key)
        val, _ = pipe.execute()
        return val is not None
    except Exception:
        return True


def verify_ws_token(token: str, expected_session_id: int, expected_channel: str) -> str:
    """Verify ephemeral WS token, ensure session/channel match and JTI single-use.
    Returns the user_id (str) on success, raises ValueError on failure.
    """
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError as e:
        raise ValueError(f"Invalid token: {e}")

    try:
        sub = payload.get("sub")
        sid = payload.get("sid")
        ch = payload.get("ch")
        jti = payload.get("jti")
        if sub is None or sid is None or ch is None or jti is None:
            raise ValueError("Malformed token payload")
        # Validate bindings
        if int(sid) != int(expected_session_id):
            raise ValueError("Session mismatch")
        if str(ch) != str(expected_channel):
            raise ValueError("Channel mismatch")
        # Enforce one-time use when Redis is available
        if not consume_jti(str(jti)):
            raise ValueError("Token already used")
        return str(sub)
    except Exception as e:
        # Wrap any casting/validation errors
        raise ValueError(str(e))
