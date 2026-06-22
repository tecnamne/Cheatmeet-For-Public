from dataclasses import dataclass


@dataclass(frozen=True)
class ChatLimits:
    # Chat messages limits per ТЗ
    messages_per_10s_per_session: int = 10  # soft burst window
    hard_messages_per_10s_per_session: int = 15  # hard burst limit
    messages_per_60s_per_session: int = 30  # soft 1-minute window 
    hard_messages_per_60s_per_session: int = 50  # hard 1-minute limit


@dataclass(frozen=True)
class TranscriptionLimits:
    # Audio transcription limits per ТЗ
    chunks_per_10s_per_session: int = 100  # soft burst window (10 chunks/s * 10s)
    hard_chunks_per_10s_per_session: int = 150  # hard burst limit
    chunks_per_60s_per_session: int = 500  # soft 1-minute window
    hard_chunks_per_60s_per_session: int = 800  # hard 1-minute limit
    
    # Bytes limits with proper windows per ТЗ
    bytes_per_10s_per_session: int = 1_500_000  # ~150KB/s * 10s soft
    hard_bytes_per_10s_per_session: int = 2_500_000  # ~250KB/s * 10s hard
    bytes_per_60s_per_session: int = 8_000_000  # ~133KB/s * 60s soft 
    hard_bytes_per_60s_per_session: int = 12_000_000  # ~200KB/s * 60s hard
    
    max_chunk_size_bytes: int = 64_000  # Single chunk size limit


@dataclass(frozen=True)
class WSSecurityFlags:
    enabled: bool = True
    strict_mode: bool = False


CHAT_LIMITS = ChatLimits()
TRANSCRIPTION_LIMITS = TranscriptionLimits()
WS_FLAGS = WSSecurityFlags()
