from pydantic import BaseModel, Field
from typing import Literal


ChannelLiteral = Literal["chat", "transcription", "candidate-transcription"]


class WSTokenRequest(BaseModel):
    session_id: int = Field(..., ge=1)
    channel: ChannelLiteral


class WSTokenResponse(BaseModel):
    token: str
    expires_in: int
