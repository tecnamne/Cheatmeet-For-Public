import time
import threading
from collections import deque, defaultdict
from typing import Tuple

from .limits_config import CHAT_LIMITS, TRANSCRIPTION_LIMITS, WS_FLAGS


class _SlidingWindow:
    """Simple sliding window counters stored in-memory per (key, window).
    Not distributed; intended as an immediate safeguard with negligible latency.
    """

    def __init__(self):
        self._lock = threading.Lock()
        self._events = defaultdict(deque)  # key -> deque[timestamps]
        self._bytes_events = defaultdict(deque)  # key -> deque[(ts, bytes)]

    def incr(self, key: str, window_sec: int, now: float | None = None) -> int:
        now = now or time.time()
        with self._lock:
            q = self._events[key]
            cutoff = now - window_sec
            while q and q[0] < cutoff:
                q.popleft()
            q.append(now)
            return len(q)

    def count(self, key: str, window_sec: int, now: float | None = None) -> int:
        now = now or time.time()
        with self._lock:
            q = self._events[key]
            cutoff = now - window_sec
            while q and q[0] < cutoff:
                q.popleft()
            return len(q)

    def add_bytes(self, key: str, amount: int, window_sec: int, now: float | None = None) -> int:
        now = now or time.time()
        with self._lock:
            q = self._bytes_events[key]
            cutoff = now - window_sec
            while q and q[0][0] < cutoff:
                q.popleft()
            q.append((now, amount))
            return sum(v for _, v in q)

    def bytes_in_window(self, key: str, window_sec: int, now: float | None = None) -> int:
        now = now or time.time()
        with self._lock:
            q = self._bytes_events[key]
            cutoff = now - window_sec
            while q and q[0][0] < cutoff:
                q.popleft()
            return sum(v for _, v in q)


class WSRateLimiter:
    def __init__(self):
        self._sw = _SlidingWindow()

    # CHAT
    def check_chat_message(self, session_id: int) -> Tuple[bool, str | None, bool]:
        """
        Returns (allowed, reason, hard_violation)
        Soft limit -> allowed True (we may later implement throttling on client).
        Hard limit -> allowed False (close connection).
        
        Uses dual window approach per ТЗ: 10s burst + 60s overall control
        """
        if not WS_FLAGS.enabled:
            return True, None, False
        
        now = time.time()
        key_10s = f"chat:{session_id}:m:10s"
        key_60s = f"chat:{session_id}:m:60s"
        
        # Check 10-second burst window
        count_10s = self._sw.incr(key_10s, window_sec=10, now=now)
        if count_10s > CHAT_LIMITS.hard_messages_per_10s_per_session:
            return False, "hard_burst_limit_exceeded", True
        
        # Check 60-second overall window  
        count_60s = self._sw.incr(key_60s, window_sec=60, now=now)
        if count_60s > CHAT_LIMITS.hard_messages_per_60s_per_session:
            return False, "hard_overall_limit_exceeded", True
        
        # Check soft limits
        if count_10s > CHAT_LIMITS.messages_per_10s_per_session:
            return True, "soft_burst_limit_exceeded", False
        if count_60s > CHAT_LIMITS.messages_per_60s_per_session:
            return True, "soft_overall_limit_exceeded", False
            
        return True, None, False

    # TRANSCRIPTION
    def check_transcription_chunk(self, session_id: int, chunk_size: int) -> Tuple[bool, str | None, bool]:
        """
        Check transcription audio chunk limits with dual window approach per ТЗ.
        
        Uses 10s burst windows + 60s overall control for both chunks and bytes.
        """
        if not WS_FLAGS.enabled:
            return True, None, False
            
        # Single chunk size guard
        if chunk_size > TRANSCRIPTION_LIMITS.max_chunk_size_bytes:
            return False, "chunk_too_large", True
            
        now = time.time()
        
        # Chunk count windows (10s burst + 60s overall)
        chunks_10s_key = f"tr:{session_id}:c:10s"
        chunks_60s_key = f"tr:{session_id}:c:60s"
        
        chunks_10s = self._sw.incr(chunks_10s_key, window_sec=10, now=now)
        chunks_60s = self._sw.incr(chunks_60s_key, window_sec=60, now=now)
        
        # Bytes windows (10s burst + 60s overall)
        bytes_10s_key = f"tr:{session_id}:b:10s"
        bytes_60s_key = f"tr:{session_id}:b:60s"
        
        bytes_10s = self._sw.add_bytes(bytes_10s_key, chunk_size, window_sec=10, now=now)
        bytes_60s = self._sw.add_bytes(bytes_60s_key, chunk_size, window_sec=60, now=now)
        
        # Hard limits check (close connection)
        if (chunks_10s > TRANSCRIPTION_LIMITS.hard_chunks_per_10s_per_session or
            chunks_60s > TRANSCRIPTION_LIMITS.hard_chunks_per_60s_per_session or
            bytes_10s > TRANSCRIPTION_LIMITS.hard_bytes_per_10s_per_session or
            bytes_60s > TRANSCRIPTION_LIMITS.hard_bytes_per_60s_per_session):
            return False, "hard_transcription_limit_exceeded", True
        
        # Soft limits check (warn but continue)
        if (chunks_10s > TRANSCRIPTION_LIMITS.chunks_per_10s_per_session or
            chunks_60s > TRANSCRIPTION_LIMITS.chunks_per_60s_per_session or
            bytes_10s > TRANSCRIPTION_LIMITS.bytes_per_10s_per_session or
            bytes_60s > TRANSCRIPTION_LIMITS.bytes_per_60s_per_session):
            return True, "soft_transcription_limit_exceeded", False
            
        return True, None, False


ws_rate_limiter = WSRateLimiter()
