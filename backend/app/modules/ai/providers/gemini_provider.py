"""Gemini API adapter. Credentials stay in the server request headers."""
import re

import httpx

from app.core.config import settings
from .base import AIProvider
from .request import request_with_retries


class GeminiProvider(AIProvider):
    async def generate(self, prompt: str) -> str:
        if not settings.GEMINI_API_KEY:
            raise RuntimeError("Gemini credentials missing")
        model = settings.GEMINI_MODEL
        if not re.fullmatch(r"[a-z0-9.-]+", model):
            raise ValueError("Invalid Gemini model")
        async with httpx.AsyncClient(timeout=httpx.Timeout(
            settings.AI_PROVIDER_READ_TIMEOUT_SECONDS,
            connect=settings.AI_PROVIDER_CONNECT_TIMEOUT_SECONDS,
        )) as client:
            response = await request_with_retries(lambda: client.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                headers={"x-goog-api-key": settings.GEMINI_API_KEY},
                json={"contents": [{"role": "user", "parts": [{"text": prompt}]}]},
            ))
        response.raise_for_status()
        candidates = response.json().get("candidates") or []
        if candidates:
            parts = candidates[0].get("content", {}).get("parts", [])
            reply = "\n".join(p["text"] for p in parts if p.get("text") and not p.get("thought"))
            if reply.strip():
                return reply.strip()
        raise ValueError("No usable answer returned")
